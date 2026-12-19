import os
import uuid
from datetime import datetime
from flask import Blueprint, request, jsonify, send_file, current_app
from sqlalchemy import func
from sqlalchemy.orm import joinedload

from models import (
    db,
    RecruiterProfile,
    CandidateProfile,
    CandidateSkill,
    Resume,
    Skill,
    Job,
    JobSkill,
    Application,
    MatchingResult,
    Notification,
    InterviewRecord,
    serialize_candidates_bulk,
    serialize_jobs_bulk,
    serialize_applications_bulk,
)
from utils.auth import role_required, get_current_user, log_activity, create_notification
from utils.storage import resolve_resume_file_path
from ai_engine import normalize_skill_name, rank_candidates_for_job

recruiter_bp = Blueprint("recruiter", __name__, url_prefix="/api/recruiter")


def _get_or_create_recruiter_profile(user):
    if not user.recruiter_profile:
        prof = RecruiterProfile(user_id=user.id, company_name=f"{user.full_name} Company")
        db.session.add(prof)
        db.session.commit()
        return prof
    return user.recruiter_profile


def _sync_job_skills(job_id: int, skills_input: list):
    if skills_input is None:
        return
    JobSkill.query.filter_by(job_id=job_id).delete()
    seen = set()
    for item in skills_input:
        if isinstance(item, dict):
            raw_name = item.get("skill_name") or item.get("name") or ""
            is_mandatory = bool(item.get("is_mandatory", True))
            weight = float(item.get("weight", 1.0))
        else:
            raw_name = str(item)
            is_mandatory = True
            weight = 1.0

        canon = normalize_skill_name(raw_name)
        if not canon or canon.lower() in seen:
            continue
        seen.add(canon.lower())

        skill_row = Skill.query.filter_by(normalized_name=canon.lower()).first()
        if not skill_row:
            skill_row = Skill(name=canon, normalized_name=canon.lower(), category="Technical")
            db.session.add(skill_row)
            db.session.flush()

        js = JobSkill(
            job_id=job_id,
            skill_id=skill_row.id,
            is_mandatory=is_mandatory,
            weight=weight,
        )
        db.session.add(js)
    db.session.commit()


@recruiter_bp.route("/dashboard", methods=["GET"])
@role_required("recruiter")
def dashboard():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    jobs = (
        Job.query.options(joinedload(Job.recruiter).joinedload(RecruiterProfile.user))
        .filter(Job.recruiter_id == rec.id)
        .order_by(Job.created_at.desc())
        .all()
    )
    job_ids = [j.id for j in jobs]

    apps = (
        Application.query.options(
            joinedload(Application.job).joinedload(Job.recruiter),
            joinedload(Application.candidate).joinedload(CandidateProfile.user),
        )
        .filter(Application.job_id.in_(job_ids))
        .order_by(Application.applied_at.desc())
        .all()
        if job_ids
        else []
    )
    interviews = (
        InterviewRecord.query.options(
            joinedload(InterviewRecord.candidate).joinedload(CandidateProfile.user),
            joinedload(InterviewRecord.recruiter).joinedload(RecruiterProfile.user),
            joinedload(InterviewRecord.application).joinedload(Application.job),
        )
        .filter(InterviewRecord.recruiter_id == rec.id)
        .order_by(InterviewRecord.scheduled_at.asc())
        .all()
    )
    unread_count = Notification.query.filter_by(user_id=user.id, is_read=False).count()

    shortlisted = sum(1 for a in apps if a.status == "shortlisted")
    active_jobs = sum(1 for j in jobs if j.is_active and not j.is_expired)

    return jsonify({
        "profile": rec.to_dict(),
        "stats": {
            "total_jobs": len(jobs),
            "active_jobs": active_jobs,
            "total_applications": len(apps),
            "shortlisted_count": shortlisted,
            "interviews_scheduled": sum(1 for iv in interviews if iv.status == "scheduled"),
            "unread_notifications": unread_count,
        },
        "recent_jobs": serialize_jobs_bulk(jobs[:5], include_skills=True),
        "recent_applications": serialize_applications_bulk(apps[:6], include_match=True),
        "upcoming_interviews": [iv.to_dict() for iv in interviews[:5]],
    }), 200


@recruiter_bp.route("/profile", methods=["GET"])
@role_required("recruiter")
def get_profile():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    return jsonify(rec.to_dict()), 200


@recruiter_bp.route("/profile", methods=["PUT"])
@role_required("recruiter")
def update_profile():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    data = request.get_json() or {}

    if data.get("full_name"):
        user.full_name = data["full_name"].strip()

    for field in ["company_name", "company_website", "company_size", "industry", "designation", "location", "bio"]:
        if field in data:
            setattr(rec, field, data[field])

    db.session.commit()
    log_activity(user.id, "RECRUITER_PROFILE_UPDATED", "recruiter_profile", rec.id, f"Updated profile for {rec.company_name}")
    return jsonify({"message": "Recruiter profile updated", "profile": rec.to_dict()}), 200


@recruiter_bp.route("/jobs", methods=["GET"])
@role_required("recruiter")
def list_jobs():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    jobs = (
        Job.query.options(joinedload(Job.recruiter).joinedload(RecruiterProfile.user))
        .filter(Job.recruiter_id == rec.id)
        .order_by(Job.created_at.desc())
        .all()
    )
    return jsonify(serialize_jobs_bulk(jobs, include_skills=True)), 200


@recruiter_bp.route("/jobs", methods=["POST"])
@role_required("recruiter")
def create_job():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    data = request.get_json() or {}

    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    qualifications = (data.get("qualifications") or "").strip()

    if not title or not description or not qualifications:
        return jsonify({"error": "Job title, description, and qualifications are required"}), 400

    try:
        min_exp = float(data.get("min_experience_years") if data.get("min_experience_years") not in (None, "") else 0.0)
        max_exp = float(data.get("max_experience_years") if data.get("max_experience_years") not in (None, "") else 10.0)
    except (TypeError, ValueError):
        return jsonify({"error": "Experience years must be valid numbers"}), 400
    if min_exp < 0 or max_exp < min_exp:
        return jsonify({"error": "Maximum experience years must be >= minimum experience years (and >= 0)"}), 400

    expires_at = None
    if data.get("expires_at"):
        try:
            expires_at = datetime.fromisoformat(str(data["expires_at"]).replace("Z", ""))
        except Exception:
            return jsonify({"error": "Invalid expires_at datetime format"}), 400

    job = Job(
        recruiter_id=rec.id,
        title=title,
        description=description,
        qualifications=qualifications,
        department=data.get("department", "Engineering"),
        location=data.get("location", "Remote"),
        job_type=data.get("job_type", "Full-time"),
        min_experience_years=min_exp,
        max_experience_years=max_exp,
        required_education=data.get("required_education", "Bachelor"),
        salary_range=data.get("salary_range", ""),
        is_active=bool(data.get("is_active", True)),
        expires_at=expires_at,
    )
    db.session.add(job)
    db.session.commit()

    skills = data.get("required_skills") or []
    _sync_job_skills(job.id, skills)

    log_activity(user.id, "JOB_CREATED", "job", job.id, f"Created job '{job.title}'")
    return jsonify({"message": "Job created successfully", "job": job.to_dict(include_skills=True)}), 201


@recruiter_bp.route("/jobs/<int:job_id>", methods=["PUT"])
@role_required("recruiter")
def update_job(job_id):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    job = Job.query.filter_by(id=job_id, recruiter_id=rec.id).first()
    if not job:
        return jsonify({"error": "Job not found"}), 404

    data = request.get_json(silent=True) or {}

    for req_field in ["title", "description", "qualifications"]:
        if req_field in data and not str(data[req_field] or "").strip():
            return jsonify({"error": f"{req_field.replace('_', ' ').title()} cannot be empty"}), 400

    for field in ["title", "description", "qualifications", "department", "location", "job_type", "required_education", "salary_range"]:
        if field in data:
            val = data[field]
            setattr(job, field, val.strip() if isinstance(val, str) else val)

    min_exp = float(data["min_experience_years"]) if "min_experience_years" in data and data["min_experience_years"] != "" else job.min_experience_years
    max_exp = float(data["max_experience_years"]) if "max_experience_years" in data and data["max_experience_years"] != "" else job.max_experience_years
    if min_exp < 0 or max_exp < min_exp:
        return jsonify({"error": "Max experience must be greater than or equal to min experience (and non-negative)"}), 400
    job.min_experience_years = min_exp
    job.max_experience_years = max_exp

    if "is_active" in data:
        job.is_active = bool(data["is_active"])
    if "expires_at" in data:
        if data["expires_at"]:
            try:
                job.expires_at = datetime.fromisoformat(str(data["expires_at"]).replace("Z", ""))
            except Exception:
                return jsonify({"error": "Invalid expiration date format"}), 400
        else:
            job.expires_at = None

    db.session.commit()
    if "required_skills" in data and isinstance(data["required_skills"], list):
        _sync_job_skills(job.id, data["required_skills"])

    # Invalidate cached AI scores for this job and refresh existing applicants immediately
    MatchingResult.query.filter_by(job_id=job.id).delete()
    db.session.commit()
    rank_candidates_for_job(job, applicants_only=True, force_recompute=True)

    log_activity(user.id, "JOB_UPDATED", "job", job.id, f"Updated job '{job.title}'")
    return jsonify({"message": "Job updated successfully", "job": job.to_dict(include_skills=True)}), 200


@recruiter_bp.route("/jobs/<int:job_id>", methods=["DELETE"])
@role_required("recruiter")
def delete_job(job_id):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    job = Job.query.filter_by(id=job_id, recruiter_id=rec.id).first()
    if not job:
        return jsonify({"error": "Job not found"}), 404

    title = job.title
    db.session.delete(job)
    db.session.commit()
    log_activity(user.id, "JOB_DELETED", "job", job_id, f"Deleted job '{title}'")
    return jsonify({"message": "Job deleted"}), 200


@recruiter_bp.route("/jobs/<int:job_id>/ranked-candidates", methods=["GET"])
@role_required("recruiter")
def get_ranked_candidates(job_id):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    job = Job.query.filter_by(id=job_id, recruiter_id=rec.id).first()
    if not job:
        return jsonify({"error": "Job not found"}), 404

    # Optional dynamic weights override via query parameters (use cache when matching default weights)
    weights = None
    if any(k in request.args for k in ["w_skills", "w_experience", "w_education", "w_text"]):
        parsed_weights = {
            "skills": float(request.args.get("w_skills", 0.50)),
            "experience": float(request.args.get("w_experience", 0.20)),
            "education": float(request.args.get("w_education", 0.10)),
            "text_similarity": float(request.args.get("w_text", 0.20)),
        }
        is_default = (
            abs(parsed_weights["skills"] - 0.50) < 1e-6
            and abs(parsed_weights["experience"] - 0.20) < 1e-6
            and abs(parsed_weights["education"] - 0.10) < 1e-6
            and abs(parsed_weights["text_similarity"] - 0.20) < 1e-6
        )
        if not is_default:
            weights = parsed_weights

    applicants_only = request.args.get("applicants_only", "true").lower() == "true"
    ranked = rank_candidates_for_job(job, weights=weights, applicants_only=applicants_only)
    return jsonify({
        "job": serialize_jobs_bulk([job], include_skills=True)[0],
        "applicants_only": applicants_only,
        "ranked_candidates": ranked,
    }), 200


@recruiter_bp.route("/applications", methods=["GET"])
@role_required("recruiter")
def view_applications():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    job_ids = [r[0] for r in db.session.query(Job.id).filter(Job.recruiter_id == rec.id).all()]
    if not job_ids:
        return jsonify([]), 200

    job_id_filter = request.args.get("job_id", type=int)
    status_filter = request.args.get("status")

    query = Application.query.options(
        joinedload(Application.job).joinedload(Job.recruiter),
        joinedload(Application.candidate).joinedload(CandidateProfile.user),
    ).filter(Application.job_id.in_(job_ids))
    if job_id_filter:
        query = query.filter(Application.job_id == job_id_filter)
    if status_filter:
        query = query.filter(Application.status == status_filter)

    apps = query.order_by(Application.applied_at.desc()).all()
    return jsonify(serialize_applications_bulk(apps, include_match=True)), 200


def _apply_application_status_update(app_id, new_status, recruiter_notes=None):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    app_row = Application.query.get(app_id)
    if not app_row or app_row.job.recruiter_id != rec.id:
        return jsonify({"error": "Application not found"}), 404

    allowed = {"applied", "under_review", "shortlisted", "interview_scheduled", "rejected", "hired"}
    if new_status not in allowed:
        return jsonify({"error": f"Invalid status. Allowed: {sorted(allowed)}"}), 400

    app_row.status = new_status
    if recruiter_notes is not None:
        app_row.recruiter_notes = recruiter_notes
    db.session.commit()

    # Notify candidate of status change
    email_res = {"sent": False, "reason": "No candidate user linked"}
    if app_row.candidate and app_row.candidate.user_id:
        email_res = create_notification(
            app_row.candidate.user_id,
            f"Application Status: {new_status.replace('_', ' ').title()}",
            f"Your application for '{app_row.job.title}' at {rec.company_name} has been updated to '{new_status.replace('_', ' ').title()}'.",
            "info" if new_status != "rejected" else "warning",
            f"/candidate/applications/{app_row.id}/track",
            send_email=True,
        )

    log_activity(user.id, "APPLICATION_STATUS_UPDATED", "application", app_row.id, f"Updated application #{app_row.id} status to {new_status}")
    return jsonify({
        "message": f"Application updated to {new_status}",
        "application": app_row.to_dict(include_match=True),
        "email_notification": email_res,
    }), 200


@recruiter_bp.route("/applications/<int:app_id>/status", methods=["PUT"])
@role_required("recruiter")
def update_application_status(app_id):
    data = request.get_json(silent=True) or {}
    return _apply_application_status_update(
        app_id,
        data.get("status"),
        data.get("recruiter_notes") if "recruiter_notes" in data else None,
    )


@recruiter_bp.route("/applications/<int:app_id>/shortlist", methods=["POST"])
@role_required("recruiter")
def shortlist_candidate(app_id):
    data = request.get_json(silent=True) or {}
    return _apply_application_status_update(
        app_id,
        "shortlisted",
        data.get("recruiter_notes") if "recruiter_notes" in data else None,
    )


@recruiter_bp.route("/applications/<int:app_id>/reject", methods=["POST"])
@role_required("recruiter")
def reject_candidate(app_id):
    data = request.get_json(silent=True) or {}
    return _apply_application_status_update(
        app_id,
        "rejected",
        data.get("recruiter_notes") if "recruiter_notes" in data else None,
    )


def _generate_jitsi_meeting_url(application_id: int) -> str:
    unique_suffix = uuid.uuid4().hex[:10]
    room_id = f"TalentMatchAI-Int-{application_id}-{unique_suffix}"
    domain = current_app.config.get("JITSI_DOMAIN", "meet.jit.si")
    return f"https://{domain}/{room_id}"


@recruiter_bp.route("/applications/<int:app_id>/interview", methods=["POST"])
@role_required("recruiter")
def schedule_interview(app_id):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    app_row = Application.query.get(app_id)
    if not app_row or app_row.job.recruiter_id != rec.id:
        return jsonify({"error": "Application not found"}), 404

    data = request.get_json(silent=True) or {}
    scheduled_raw = data.get("scheduled_at")
    if not scheduled_raw:
        return jsonify({"error": "scheduled_at datetime is required"}), 400
    try:
        scheduled_dt = datetime.fromisoformat(scheduled_raw.replace("Z", ""))
    except Exception:
        return jsonify({"error": "Invalid datetime format. Use ISO format YYYY-MM-DDTHH:MM"}), 400

    interview_mode = (data.get("interview_mode") or "Video Call").strip()
    custom_link = (data.get("meeting_link") or "").strip()

    if interview_mode.lower() == "on-site":
        meeting_link = custom_link or None
    else:
        # Always generate a unique Jitsi Meet room URL unless a valid non-legacy custom URL is supplied
        if custom_link and "meet.talentmatch.ai" not in custom_link:
            meeting_link = custom_link
        else:
            meeting_link = _generate_jitsi_meeting_url(app_row.id)

    iv = InterviewRecord(
        application_id=app_row.id,
        recruiter_id=rec.id,
        candidate_id=app_row.candidate_id,
        scheduled_at=scheduled_dt,
        interview_mode=interview_mode,
        meeting_link=meeting_link,
        status="scheduled",
        feedback=data.get("feedback", ""),
    )
    app_row.status = "interview_scheduled"
    db.session.add(iv)
    db.session.commit()

    email_res = {"sent": False, "reason": "No candidate user linked"}
    if app_row.candidate and app_row.candidate.user_id:
        email_res = create_notification(
            app_row.candidate.user_id,
            "Interview Scheduled",
            f"Interview scheduled for '{app_row.job.title}' on {scheduled_dt.strftime('%Y-%m-%d %H:%M')} ({iv.interview_mode})."
            + (" Join link ready in your dashboard." if iv.meeting_link else ""),
            "success",
            f"/interview/{iv.id}" if iv.meeting_link else f"/candidate/applications/{app_row.id}/track",
            send_email=True,
        )

    log_activity(user.id, "INTERVIEW_SCHEDULED", "interview", iv.id, f"Scheduled {iv.interview_mode} interview for application #{app_row.id}")
    return jsonify({
        "message": "Interview scheduled",
        "interview": iv.to_dict(),
        "email_notification": email_res,
    }), 201


@recruiter_bp.route("/interviews", methods=["GET"])
@role_required("recruiter")
def list_interviews():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    interviews = rec.interviews.order_by(InterviewRecord.scheduled_at.desc()).all()
    return jsonify([iv.to_dict() for iv in interviews]), 200


@recruiter_bp.route("/interviews/<int:interview_id>", methods=["PUT"])
@role_required("recruiter")
def update_interview(interview_id):
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    iv = InterviewRecord.query.filter_by(id=interview_id, recruiter_id=rec.id).first()
    if not iv:
        return jsonify({"error": "Interview record not found"}), 404

    data = request.get_json(silent=True) or {}
    if "status" in data:
        if data["status"] not in {"scheduled", "completed", "cancelled", "rescheduled"}:
            return jsonify({"error": "Invalid interview status"}), 400
        iv.status = data["status"]
    if "feedback" in data:
        iv.feedback = data["feedback"]
    if "interview_mode" in data:
        iv.interview_mode = data["interview_mode"]
    if "meeting_link" in data:
        custom_link = (data["meeting_link"] or "").strip()
        if custom_link and "meet.talentmatch.ai" not in custom_link:
            iv.meeting_link = custom_link
    if (iv.interview_mode or "").lower() != "on-site" and (not iv.meeting_link or "meet.talentmatch.ai" in iv.meeting_link):
        iv.meeting_link = _generate_jitsi_meeting_url(iv.application_id)
    if data.get("scheduled_at"):
        try:
            iv.scheduled_at = datetime.fromisoformat(str(data["scheduled_at"]).replace("Z", ""))
        except Exception:
            return jsonify({"error": "Invalid scheduled_at datetime format. Use ISO format YYYY-MM-DDTHH:MM"}), 400

    db.session.commit()

    email_res = {"sent": False, "reason": "No notification triggered"}
    if iv.candidate and iv.candidate.user_id and iv.status in {"rescheduled", "cancelled"}:
        job_title = iv.application.job.title if iv.application and iv.application.job else "Position"
        if iv.status == "rescheduled":
            email_res = create_notification(
                iv.candidate.user_id,
                "Interview Rescheduled",
                f"Your {iv.interview_mode} interview for '{job_title}' has been rescheduled to {iv.scheduled_at.strftime('%Y-%m-%d %H:%M')}.",
                "info",
                f"/interview/{iv.id}" if iv.meeting_link else "/candidate/dashboard",
                send_email=True,
            )
        else:
            email_res = create_notification(
                iv.candidate.user_id,
                "Interview Cancelled",
                f"Your interview for '{job_title}' scheduled on {iv.scheduled_at.strftime('%Y-%m-%d %H:%M')} has been cancelled.",
                "warning",
                f"/candidate/applications/{iv.application_id}/track",
                send_email=True,
            )

    log_activity(user.id, "INTERVIEW_UPDATED", "interview", iv.id, f"Updated interview #{iv.id} status to {iv.status}")
    return jsonify({
        "message": "Interview updated",
        "interview": iv.to_dict(),
        "email_notification": email_res,
    }), 200


@recruiter_bp.route("/candidates/search", methods=["GET"])
@role_required("recruiter")
def search_candidates():
    q = (request.args.get("q") or "").strip().lower()
    skill_filter = (request.args.get("skill") or "").strip().lower()
    min_exp = request.args.get("min_experience", type=float)
    edu_filter = (request.args.get("education") or "").strip().lower()

    candidates = CandidateProfile.query.options(joinedload(CandidateProfile.user)).all()
    serialized = serialize_candidates_bulk(candidates, include_skills=True, include_latest_resume=True)

    results = []
    for cand, cand_dict in zip(candidates, serialized):
        if cand.user and not cand.user.is_active:
            continue
        if min_exp is not None and (cand.years_experience or 0) < min_exp:
            continue
        if edu_filter and edu_filter not in (cand.education_level or "").lower():
            continue

        cand_skills = [s["skill_name"].lower() for s in cand_dict.get("skills", []) if s.get("skill_name")]
        if skill_filter and not any(skill_filter in s for s in cand_skills):
            continue

        if q:
            haystack = f"{cand_dict.get('full_name') or ''} {cand.headline or ''} {cand.summary or ''} {cand.desired_role or ''} {' '.join(cand_skills)}".lower()
            if q not in haystack:
                continue

        results.append(cand_dict)

    return jsonify(results), 200


@recruiter_bp.route("/candidates/<int:candidate_id>", methods=["GET"])
@role_required("recruiter", "admin")
def get_candidate_profile(candidate_id):
    user = get_current_user()
    cand = CandidateProfile.query.get(candidate_id)
    if not cand:
        return jsonify({"error": "Candidate not found"}), 404
    res = cand.to_dict(include_skills=True, include_latest_resume=True)
    res["resumes"] = [r.to_dict(include_raw_text=True) for r in cand.resumes.order_by(Resume.uploaded_at.desc()).all()]

    if user.role == "recruiter":
        rec = _get_or_create_recruiter_profile(user)
        rec_job_ids = [j.id for j in rec.jobs.all()]
        apps = (
            Application.query.filter(
                Application.candidate_id == cand.id,
                Application.job_id.in_(rec_job_ids),
            )
            .order_by(Application.applied_at.desc())
            .all()
            if rec_job_ids
            else []
        )
    else:
        apps = cand.applications.order_by(Application.applied_at.desc()).all()

    res["applications"] = [a.to_dict(include_match=True) for a in apps]
    return jsonify(res), 200


@recruiter_bp.route("/candidates/<int:candidate_id>/resume/preview", methods=["GET"])
@role_required("recruiter", "admin")
def preview_candidate_resume(candidate_id):
    cand = CandidateProfile.query.get(candidate_id)
    if not cand:
        return jsonify({"error": "Candidate not found"}), 404
    resume_id = request.args.get("resume_id", type=int)
    if resume_id:
        resume_row = Resume.query.filter_by(id=resume_id, candidate_id=cand.id).first()
    else:
        resume_row = cand.resumes.order_by(Resume.uploaded_at.desc()).first()

    resolved_path = resolve_resume_file_path(resume_row)
    if not resume_row or not resolved_path:
        return jsonify({"error": "Resume PDF not found"}), 404
    return send_file(resolved_path, mimetype="application/pdf", as_attachment=False, download_name=resume_row.file_name)


@recruiter_bp.route("/analytics", methods=["GET"])
@role_required("recruiter")
def recruitment_analytics():
    user = get_current_user()
    rec = _get_or_create_recruiter_profile(user)
    jobs = rec.jobs.all()
    job_ids = [j.id for j in jobs]
    apps = Application.query.filter(Application.job_id.in_(job_ids)).all() if job_ids else []
    matches = MatchingResult.query.filter(MatchingResult.job_id.in_(job_ids)).all() if job_ids else []

    status_dist = {}
    app_count_by_job = {}
    shortlisted_by_job = {}
    for st in ["applied", "under_review", "shortlisted", "interview_scheduled", "hired", "rejected"]:
        status_dist[st] = 0
    for a in apps:
        if a.status in status_dist:
            status_dist[a.status] += 1
        app_count_by_job[a.job_id] = app_count_by_job.get(a.job_id, 0) + 1
        if a.status == "shortlisted":
            shortlisted_by_job[a.job_id] = shortlisted_by_job.get(a.job_id, 0) + 1

    applications_per_job = [
        {
            "job_title": j.title[:24] + ("..." if len(j.title) > 24 else ""),
            "applications": app_count_by_job.get(j.id, 0),
            "shortlisted": shortlisted_by_job.get(j.id, 0),
        }
        for j in jobs
    ]

    score_buckets = {"0-40%": 0, "40-60%": 0, "60-80%": 0, "80-100%": 0}
    for m in matches:
        s = m.overall_score
        if s < 40:
            score_buckets["0-40%"] += 1
        elif s < 60:
            score_buckets["40-60%"] += 1
        elif s < 80:
            score_buckets["60-80%"] += 1
        else:
            score_buckets["80-100%"] += 1

    return jsonify({
        "status_distribution": [{"status": k.replace("_", " ").title(), "count": v} for k, v in status_dist.items()],
        "applications_per_job": applications_per_job,
        "match_score_distribution": [{"range": k, "count": v} for k, v in score_buckets.items()],
        "total_jobs": len(jobs),
        "total_applications": len(apps),
        "avg_match_score": round(sum(m.overall_score for m in matches) / len(matches), 2) if matches else 0.0,
    }), 200


@recruiter_bp.route("/notifications", methods=["GET"])
@role_required("recruiter")
def get_notifications():
    user = get_current_user()
    notifs = Notification.query.filter_by(user_id=user.id).order_by(Notification.created_at.desc()).all()
    return jsonify([n.to_dict() for n in notifs]), 200


@recruiter_bp.route("/notifications/<int:notif_id>/read", methods=["PUT"])
@role_required("recruiter")
def mark_notif_read(notif_id):
    user = get_current_user()
    n = Notification.query.filter_by(id=notif_id, user_id=user.id).first()
    if not n:
        return jsonify({"error": "Notification not found"}), 404
    n.is_read = True
    db.session.commit()
    return jsonify(n.to_dict()), 200


@recruiter_bp.route("/notifications/read-all", methods=["PUT"])
@role_required("recruiter")
def mark_all_notifs_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "All recruiter notifications marked as read"}), 200
