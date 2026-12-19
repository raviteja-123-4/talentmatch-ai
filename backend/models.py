import json
from collections import defaultdict
from datetime import datetime
from urllib.parse import urlparse
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func
from sqlalchemy.orm import joinedload
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()
_UNSET = object()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(190), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum("candidate", "recruiter", "admin", name="user_roles"), nullable=False, default="candidate")
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    candidate_profile = db.relationship("CandidateProfile", backref="user", uselist=False, cascade="all, delete-orphan")
    recruiter_profile = db.relationship("RecruiterProfile", backref="user", uselist=False, cascade="all, delete-orphan")
    notifications = db.relationship("Notification", backref="user", lazy="dynamic", cascade="all, delete-orphan")
    activity_logs = db.relationship("ActivityLog", backref="user", lazy="dynamic")

    def set_password(self, password: str):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class CandidateProfile(db.Model):
    __tablename__ = "candidate_profiles"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    phone = db.Column(db.String(40), nullable=True)
    location = db.Column(db.String(120), nullable=True)
    headline = db.Column(db.String(200), nullable=True)
    summary = db.Column(db.Text, nullable=True)
    years_experience = db.Column(db.Float, nullable=False, default=0.0)
    education_level = db.Column(db.String(100), nullable=True)
    education_details = db.Column(db.Text, nullable=True)
    desired_role = db.Column(db.String(150), nullable=True)
    portfolio_url = db.Column(db.String(255), nullable=True)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    resumes = db.relationship("Resume", backref="candidate", lazy="dynamic", cascade="all, delete-orphan")
    skills = db.relationship("CandidateSkill", backref="candidate", lazy="dynamic", cascade="all, delete-orphan")
    applications = db.relationship("Application", backref="candidate", lazy="dynamic", cascade="all, delete-orphan")
    matching_results = db.relationship("MatchingResult", backref="candidate", lazy="dynamic", cascade="all, delete-orphan")
    interviews = db.relationship("InterviewRecord", backref="candidate", lazy="dynamic", cascade="all, delete-orphan")

    def to_dict(
        self,
        include_skills=True,
        include_latest_resume=False,
        prefetched_skills=_UNSET,
        prefetched_latest_resume=_UNSET,
    ):
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "full_name": self.user.full_name if self.user else None,
            "email": self.user.email if self.user else None,
            "phone": self.phone,
            "location": self.location,
            "headline": self.headline,
            "summary": self.summary,
            "years_experience": self.years_experience,
            "education_level": self.education_level,
            "education_details": self.education_details,
            "desired_role": self.desired_role,
            "portfolio_url": self.portfolio_url,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_skills:
            skills_list = self.skills.all() if prefetched_skills is _UNSET else prefetched_skills
            data["skills"] = [cs.to_dict() for cs in skills_list]
        if include_latest_resume:
            latest = (
                self.resumes.order_by(Resume.uploaded_at.desc()).first()
                if prefetched_latest_resume is _UNSET
                else prefetched_latest_resume
            )
            data["latest_resume"] = latest.to_dict() if latest else None
        return data


class RecruiterProfile(db.Model):
    __tablename__ = "recruiter_profiles"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    company_name = db.Column(db.String(180), nullable=False, default="")
    company_website = db.Column(db.String(255), nullable=True)
    company_size = db.Column(db.String(60), nullable=True)
    industry = db.Column(db.String(120), nullable=True)
    designation = db.Column(db.String(120), nullable=True)
    location = db.Column(db.String(120), nullable=True)
    bio = db.Column(db.Text, nullable=True)
    verified = db.Column(db.Boolean, nullable=False, default=False)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    jobs = db.relationship("Job", backref="recruiter", lazy="dynamic", cascade="all, delete-orphan")
    interviews = db.relationship("InterviewRecord", backref="recruiter", lazy="dynamic", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "full_name": self.user.full_name if self.user else None,
            "email": self.user.email if self.user else None,
            "company_name": self.company_name,
            "company_website": self.company_website,
            "company_size": self.company_size,
            "industry": self.industry,
            "designation": self.designation,
            "location": self.location,
            "bio": self.bio,
            "verified": self.verified,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Resume(db.Model):
    __tablename__ = "resumes"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    candidate_id = db.Column(db.Integer, db.ForeignKey("candidate_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    raw_text = db.Column(db.Text, nullable=True)
    extracted_email = db.Column(db.String(190), nullable=True)
    extracted_phone = db.Column(db.String(40), nullable=True)
    extracted_education = db.Column(db.String(255), nullable=True)
    extracted_experience_years = db.Column(db.Float, nullable=True)
    extracted_skills_json = db.Column(db.Text, nullable=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=False)
    uploaded_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self, include_raw_text=True):
        try:
            skills_list = json.loads(self.extracted_skills_json) if self.extracted_skills_json else []
        except Exception:
            skills_list = []
        data = {
            "id": self.id,
            "candidate_id": self.candidate_id,
            "file_name": self.file_name,
            "extracted_email": self.extracted_email,
            "extracted_phone": self.extracted_phone,
            "extracted_education": self.extracted_education,
            "extracted_experience_years": self.extracted_experience_years,
            "extracted_skills": skills_list,
            "is_verified": self.is_verified,
            "uploaded_at": self.uploaded_at.isoformat() if self.uploaded_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_raw_text:
            data["raw_text"] = self.raw_text
        return data


class Skill(db.Model):
    __tablename__ = "skills"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    normalized_name = db.Column(db.String(100), unique=True, nullable=False, index=True)
    category = db.Column(db.String(80), nullable=False, default="Technical")
    learning_resources_json = db.Column(db.Text, nullable=True)

    def to_dict(self):
        try:
            resources = json.loads(self.learning_resources_json) if self.learning_resources_json else []
        except Exception:
            resources = []
        return {
            "id": self.id,
            "name": self.name,
            "normalized_name": self.normalized_name,
            "category": self.category,
            "learning_resources": resources,
        }


class CandidateSkill(db.Model):
    __tablename__ = "candidate_skills"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    candidate_id = db.Column(db.Integer, db.ForeignKey("candidate_profiles.id", ondelete="CASCADE"), nullable=False)
    skill_id = db.Column(db.Integer, db.ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    proficiency = db.Column(db.String(40), nullable=False, default="Intermediate")
    years_used = db.Column(db.Float, nullable=False, default=1.0)
    source = db.Column(
        db.Enum("resume_extracted", "manual_verified", name="skill_sources"),
        nullable=False,
        default="resume_extracted",
    )

    skill = db.relationship("Skill")

    __table_args__ = (db.UniqueConstraint("candidate_id", "skill_id", name="uq_candidate_skill"),)

    def to_dict(self):
        return {
            "id": self.id,
            "candidate_id": self.candidate_id,
            "skill_id": self.skill_id,
            "skill_name": self.skill.name if self.skill else None,
            "category": self.skill.category if self.skill else None,
            "proficiency": self.proficiency,
            "years_used": self.years_used,
            "source": self.source,
        }


class Job(db.Model):
    __tablename__ = "jobs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    recruiter_id = db.Column(db.Integer, db.ForeignKey("recruiter_profiles.id", ondelete="CASCADE"), nullable=False)
    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, nullable=False)
    qualifications = db.Column(db.Text, nullable=False)
    department = db.Column(db.String(120), nullable=True)
    location = db.Column(db.String(120), nullable=False, default="Remote")
    job_type = db.Column(db.String(60), nullable=False, default="Full-time")
    min_experience_years = db.Column(db.Float, nullable=False, default=0.0)
    max_experience_years = db.Column(db.Float, nullable=False, default=10.0)
    required_education = db.Column(db.String(100), nullable=False, default="Bachelor")
    salary_range = db.Column(db.String(100), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    expires_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    required_skills = db.relationship("JobSkill", backref="job", lazy="dynamic", cascade="all, delete-orphan")
    applications = db.relationship("Application", backref="job", lazy="dynamic", cascade="all, delete-orphan")
    matching_results = db.relationship("MatchingResult", backref="job", lazy="dynamic", cascade="all, delete-orphan")

    @property
    def is_expired(self) -> bool:
        if self.expires_at is None:
            return False
        return self.expires_at < datetime.utcnow()

    def to_dict(self, include_skills=True, prefetched_app_count=_UNSET, prefetched_skills=_UNSET):
        app_count = self.applications.count() if prefetched_app_count is _UNSET else prefetched_app_count
        data = {
            "id": self.id,
            "recruiter_id": self.recruiter_id,
            "company_name": self.recruiter.company_name if self.recruiter else "Partner Company",
            "recruiter_name": self.recruiter.user.full_name if (self.recruiter and self.recruiter.user) else None,
            "title": self.title,
            "description": self.description,
            "qualifications": self.qualifications,
            "department": self.department,
            "location": self.location,
            "job_type": self.job_type,
            "min_experience_years": self.min_experience_years,
            "max_experience_years": self.max_experience_years,
            "required_education": self.required_education,
            "salary_range": self.salary_range,
            "is_active": self.is_active,
            "is_expired": self.is_expired,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "applications_count": app_count,
        }
        if include_skills:
            req_skills = self.required_skills.all() if prefetched_skills is _UNSET else prefetched_skills
            data["required_skills"] = [js.to_dict() for js in req_skills]
        return data


class JobSkill(db.Model):
    __tablename__ = "job_skills"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id = db.Column(db.Integer, db.ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    skill_id = db.Column(db.Integer, db.ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    is_mandatory = db.Column(db.Boolean, nullable=False, default=True)
    weight = db.Column(db.Float, nullable=False, default=1.0)

    skill = db.relationship("Skill")

    __table_args__ = (db.UniqueConstraint("job_id", "skill_id", name="uq_job_skill"),)

    def to_dict(self):
        return {
            "id": self.id,
            "job_id": self.job_id,
            "skill_id": self.skill_id,
            "skill_name": self.skill.name if self.skill else None,
            "category": self.skill.category if self.skill else None,
            "is_mandatory": self.is_mandatory,
            "weight": self.weight,
        }


class Application(db.Model):
    __tablename__ = "applications"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id = db.Column(db.Integer, db.ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey("candidate_profiles.id", ondelete="CASCADE"), nullable=False)
    resume_id = db.Column(db.Integer, db.ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    status = db.Column(
        db.Enum(
            "applied",
            "under_review",
            "shortlisted",
            "interview_scheduled",
            "rejected",
            "hired",
            name="application_statuses",
        ),
        nullable=False,
        default="applied",
    )
    cover_note = db.Column(db.Text, nullable=True)
    recruiter_notes = db.Column(db.Text, nullable=True)
    applied_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    resume = db.relationship("Resume")
    interviews = db.relationship("InterviewRecord", backref="application", lazy="dynamic", cascade="all, delete-orphan")
    matching_result = db.relationship("MatchingResult", backref="application", uselist=False)

    __table_args__ = (db.UniqueConstraint("job_id", "candidate_id", name="uq_job_candidate_app"),)

    def to_dict(self, include_match=True, prefetched_match=_UNSET, prefetched_interviews=_UNSET):
        if include_match:
            match = (
                MatchingResult.query.filter_by(job_id=self.job_id, candidate_id=self.candidate_id).first()
                if prefetched_match is _UNSET
                else prefetched_match
            )
        else:
            match = None
        iv_list = (
            self.interviews.order_by(InterviewRecord.scheduled_at.desc()).all()
            if prefetched_interviews is _UNSET
            else prefetched_interviews
        )
        data = {
            "id": self.id,
            "job_id": self.job_id,
            "job_title": self.job.title if self.job else None,
            "company_name": self.job.recruiter.company_name if (self.job and self.job.recruiter) else None,
            "job_location": self.job.location if self.job else None,
            "candidate_id": self.candidate_id,
            "candidate_name": self.candidate.user.full_name if (self.candidate and self.candidate.user) else None,
            "candidate_email": self.candidate.user.email if (self.candidate and self.candidate.user) else None,
            "candidate_headline": self.candidate.headline if self.candidate else None,
            "candidate_experience": self.candidate.years_experience if self.candidate else 0,
            "candidate_education": self.candidate.education_level if self.candidate else None,
            "resume_id": self.resume_id,
            "status": self.status,
            "cover_note": self.cover_note,
            "recruiter_notes": self.recruiter_notes,
            "applied_at": self.applied_at.isoformat() if self.applied_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "interviews": [iv.to_dict() for iv in iv_list],
        }
        if include_match:
            data["match_result"] = match.to_dict() if match else None
        return data


class MatchingResult(db.Model):
    __tablename__ = "matching_results"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id = db.Column(db.Integer, db.ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey("candidate_profiles.id", ondelete="CASCADE"), nullable=False)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id", ondelete="SET NULL"), nullable=True)
    overall_score = db.Column(db.Float, nullable=False, default=0.0)
    skills_score = db.Column(db.Float, nullable=False, default=0.0)
    experience_score = db.Column(db.Float, nullable=False, default=0.0)
    education_score = db.Column(db.Float, nullable=False, default=0.0)
    text_similarity_score = db.Column(db.Float, nullable=False, default=0.0)
    matching_skills_json = db.Column(db.Text, nullable=True)
    missing_skills_json = db.Column(db.Text, nullable=True)
    skill_gap_recommendations_json = db.Column(db.Text, nullable=True)
    explanation = db.Column(db.Text, nullable=True)
    weights_used_json = db.Column(db.Text, nullable=True)
    computed_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (db.UniqueConstraint("job_id", "candidate_id", name="uq_match_job_candidate"),)

    def to_dict(self):
        def _parse(val, default):
            try:
                return json.loads(val) if val else default
            except Exception:
                return default

        return {
            "id": self.id,
            "job_id": self.job_id,
            "job_title": self.job.title if self.job else None,
            "company_name": self.job.recruiter.company_name if (self.job and self.job.recruiter) else None,
            "candidate_id": self.candidate_id,
            "application_id": self.application_id,
            "overall_score": round(self.overall_score, 2),
            "skills_score": round(self.skills_score, 2),
            "experience_score": round(self.experience_score, 2),
            "education_score": round(self.education_score, 2),
            "text_similarity_score": round(self.text_similarity_score, 2),
            "matching_skills": _parse(self.matching_skills_json, []),
            "missing_skills": _parse(self.missing_skills_json, []),
            "skill_gap_recommendations": _parse(self.skill_gap_recommendations_json, []),
            "explanation": self.explanation,
            "weights_used": _parse(self.weights_used_json, {}),
            "computed_at": self.computed_at.isoformat() if self.computed_at else None,
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(180), nullable=False)
    message = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(50), nullable=False, default="info")
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    link = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "message": self.message,
            "type": self.type,
            "is_read": self.is_read,
            "link": self.link,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class InterviewRecord(db.Model):
    __tablename__ = "interview_records"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id", ondelete="CASCADE"), nullable=False)
    recruiter_id = db.Column(db.Integer, db.ForeignKey("recruiter_profiles.id", ondelete="CASCADE"), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey("candidate_profiles.id", ondelete="CASCADE"), nullable=False)
    scheduled_at = db.Column(db.DateTime, nullable=False)
    interview_mode = db.Column(db.String(80), nullable=False, default="Video Call")
    meeting_link = db.Column(db.String(255), nullable=True)
    status = db.Column(
        db.Enum("scheduled", "completed", "cancelled", "rescheduled", name="interview_statuses"),
        nullable=False,
        default="scheduled",
    )
    feedback = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        room_name = None
        if self.meeting_link:
            parsed = urlparse(self.meeting_link)
            path_part = (parsed.path or "").strip("/")
            room_name = path_part if path_part else None
        return {
            "id": self.id,
            "application_id": self.application_id,
            "recruiter_id": self.recruiter_id,
            "candidate_id": self.candidate_id,
            "candidate_name": self.candidate.user.full_name if (self.candidate and self.candidate.user) else None,
            "recruiter_name": self.recruiter.user.full_name if (self.recruiter and self.recruiter.user) else None,
            "company_name": self.recruiter.company_name if self.recruiter else None,
            "job_title": self.application.job.title if (self.application and self.application.job) else None,
            "scheduled_at": self.scheduled_at.isoformat() if self.scheduled_at else None,
            "interview_mode": self.interview_mode,
            "meeting_link": self.meeting_link,
            "room_name": room_name,
            "status": self.status,
            "feedback": self.feedback,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = db.Column(db.String(120), nullable=False)
    entity_type = db.Column(db.String(80), nullable=True)
    entity_id = db.Column(db.Integer, nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_name": self.user.full_name if self.user else "System",
            "user_role": self.user.role if self.user else "system",
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "details": self.details,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


def serialize_candidates_bulk(candidates, include_skills=True, include_latest_resume=False):
    """Serialize CandidateProfile rows using O(1) bulk queries instead of per-row lazy loading."""
    if not candidates:
        return []
    cand_ids = [c.id for c in candidates]
    skills_by_cand = defaultdict(list)
    if include_skills:
        for cs in (
            CandidateSkill.query.options(joinedload(CandidateSkill.skill))
            .filter(CandidateSkill.candidate_id.in_(cand_ids))
            .all()
        ):
            skills_by_cand[cs.candidate_id].append(cs)

    latest_resume_by_cand = {}
    if include_latest_resume:
        for res in (
            Resume.query.filter(Resume.candidate_id.in_(cand_ids))
            .order_by(Resume.uploaded_at.desc())
            .all()
        ):
            if res.candidate_id not in latest_resume_by_cand:
                latest_resume_by_cand[res.candidate_id] = res

    return [
        c.to_dict(
            include_skills=include_skills,
            include_latest_resume=include_latest_resume,
            prefetched_skills=skills_by_cand.get(c.id, []) if include_skills else _UNSET,
            prefetched_latest_resume=latest_resume_by_cand.get(c.id) if include_latest_resume else _UNSET,
        )
        for c in candidates
    ]


def serialize_jobs_bulk(jobs, include_skills=True):
    """Serialize Job rows using O(1) bulk queries for application counts and skills."""
    if not jobs:
        return []
    job_ids = [j.id for j in jobs]
    app_counts = defaultdict(int)
    for jid, cnt in (
        db.session.query(Application.job_id, func.count(Application.id))
        .filter(Application.job_id.in_(job_ids))
        .group_by(Application.job_id)
        .all()
    ):
        app_counts[jid] = cnt

    skills_by_job = defaultdict(list)
    if include_skills:
        for js in (
            JobSkill.query.options(joinedload(JobSkill.skill))
            .filter(JobSkill.job_id.in_(job_ids))
            .all()
        ):
            skills_by_job[js.job_id].append(js)

    return [
        j.to_dict(
            include_skills=include_skills,
            prefetched_app_count=app_counts.get(j.id, 0),
            prefetched_skills=skills_by_job.get(j.id, []) if include_skills else _UNSET,
        )
        for j in jobs
    ]


def serialize_applications_bulk(apps, include_match=True):
    """Serialize Application rows using O(1) bulk queries for MatchingResult and InterviewRecord."""
    if not apps:
        return []
    app_ids = [a.id for a in apps]
    job_ids = list({a.job_id for a in apps})
    cand_ids = list({a.candidate_id for a in apps})

    interviews_by_app = defaultdict(list)
    for iv in (
        InterviewRecord.query.options(
            joinedload(InterviewRecord.candidate).joinedload(CandidateProfile.user),
            joinedload(InterviewRecord.recruiter).joinedload(RecruiterProfile.user),
            joinedload(InterviewRecord.application).joinedload(Application.job),
        )
        .filter(InterviewRecord.application_id.in_(app_ids))
        .order_by(InterviewRecord.scheduled_at.desc())
        .all()
    ):
        interviews_by_app[iv.application_id].append(iv)

    matches_by_pair = {}
    if include_match:
        for m in (
            MatchingResult.query.options(joinedload(MatchingResult.job).joinedload(Job.recruiter))
            .filter(MatchingResult.job_id.in_(job_ids), MatchingResult.candidate_id.in_(cand_ids))
            .all()
        ):
            matches_by_pair[(m.job_id, m.candidate_id)] = m

    return [
        a.to_dict(
            include_match=include_match,
            prefetched_match=matches_by_pair.get((a.job_id, a.candidate_id)) if include_match else _UNSET,
            prefetched_interviews=interviews_by_app.get(a.id, []),
        )
        for a in apps
    ]
