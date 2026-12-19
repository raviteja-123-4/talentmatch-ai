"""
AI Job Recommendation & Candidate Ranking Service Layer.
Coordinates MySQL database entities with `ai_engine.matcher`.
Optimized for low SQL round-trips across remote cloud databases using bulk queries,
SQLAlchemy joinedload, and cached MatchingResult lookups on read-only endpoints.
"""

import json
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import joinedload

from models import (
    db,
    Job,
    JobSkill,
    RecruiterProfile,
    CandidateProfile,
    CandidateSkill,
    Resume,
    Application,
    MatchingResult,
)
from .matcher import compute_match_score, DEFAULT_WEIGHTS


def _build_candidate_payload(
    candidate: CandidateProfile,
    prefetched_skills: Optional[List[CandidateSkill]] = None,
    prefetched_latest_resume: Optional[Resume] = None,
    resume_loaded: bool = False,
) -> Dict:
    latest_resume = (
        prefetched_latest_resume
        if resume_loaded
        else candidate.resumes.order_by(Resume.uploaded_at.desc()).first()
    )
    skill_rows = prefetched_skills if prefetched_skills is not None else candidate.skills.options(joinedload(CandidateSkill.skill)).all()
    verified_skills = [cs.skill.name for cs in skill_rows if cs.skill]

    resume_text = ""
    if latest_resume:
        resume_text = latest_resume.raw_text or ""
        if not verified_skills and latest_resume.extracted_skills_json:
            try:
                verified_skills = json.loads(latest_resume.extracted_skills_json)
            except Exception:
                pass

    return {
        "candidate_id": candidate.id,
        "headline": candidate.headline or "",
        "desired_role": candidate.desired_role or "",
        "summary": candidate.summary or "",
        "years_experience": candidate.years_experience or 0.0,
        "education_level": candidate.education_level or (latest_resume.extracted_education if latest_resume else ""),
        "skills": verified_skills,
        "resume_text": resume_text,
    }


def _build_job_payload(job: Job, prefetched_job_skills: Optional[List[JobSkill]] = None) -> Dict:
    req_skills = (
        prefetched_job_skills
        if prefetched_job_skills is not None
        else job.required_skills.options(joinedload(JobSkill.skill)).all()
    )
    return {
        "job_id": job.id,
        "title": job.title,
        "department": job.department or "",
        "description": job.description,
        "qualifications": job.qualifications,
        "min_experience_years": job.min_experience_years,
        "max_experience_years": job.max_experience_years,
        "required_education": job.required_education,
        "required_skills": [
            {
                "skill_name": js.skill.name,
                "category": js.skill.category,
                "is_mandatory": js.is_mandatory,
                "weight": js.weight,
            }
            for js in req_skills
            if js.skill
        ],
    }


def _upsert_match_row(
    job_id: int,
    candidate_id: int,
    result: Dict,
    existing_row: Optional[MatchingResult] = None,
    application: Optional[Application] = None,
) -> MatchingResult:
    match_row = existing_row
    if not match_row:
        match_row = MatchingResult(job_id=job_id, candidate_id=candidate_id)
        db.session.add(match_row)

    if application:
        match_row.application_id = application.id

    match_row.overall_score = result["overall_score"]
    match_row.skills_score = result["skills_score"]
    match_row.experience_score = result["experience_score"]
    match_row.education_score = result["education_score"]
    match_row.text_similarity_score = result["text_similarity_score"]
    match_row.matching_skills_json = json.dumps(result["matching_skills"])
    match_row.missing_skills_json = json.dumps(result["missing_skills"])
    match_row.skill_gap_recommendations_json = json.dumps(result["skill_gap_recommendations"])
    match_row.explanation = result["explanation"]
    match_row.weights_used_json = json.dumps(result["weights_used"])
    match_row.computed_at = datetime.utcnow()
    return match_row


def compute_and_store_match(
    job: Job,
    candidate: CandidateProfile,
    weights: Optional[Dict[str, float]] = None,
    application: Optional[Application] = None,
    commit: bool = True,
    cand_payload: Optional[Dict] = None,
    job_payload: Optional[Dict] = None,
    existing_row: Optional[MatchingResult] = None,
    lookup_existing: bool = True,
) -> Dict:
    resolved_cand = cand_payload or _build_candidate_payload(candidate)
    resolved_job = job_payload or _build_job_payload(job)
    result = compute_match_score(resolved_cand, resolved_job, custom_weights=weights or DEFAULT_WEIGHTS)

    row = existing_row
    if row is None and lookup_existing:
        row = MatchingResult.query.filter_by(job_id=job.id, candidate_id=candidate.id).first()

    row = _upsert_match_row(job.id, candidate.id, result, existing_row=row, application=application)

    if commit:
        db.session.commit()

    return {
        **result,
        "id": row.id,
        "job_id": job.id,
        "candidate_id": candidate.id,
    }


def _bulk_job_metadata(job_ids: List[int]) -> tuple[Dict[int, List[JobSkill]], Dict[int, int]]:
    """Fetch required skills and application counts for many jobs in 2 bulk SQL queries."""
    skills_by_job: Dict[int, List[JobSkill]] = defaultdict(list)
    app_counts: Dict[int, int] = defaultdict(int)
    if not job_ids:
        return skills_by_job, app_counts

    for js in (
        JobSkill.query.options(joinedload(JobSkill.skill))
        .filter(JobSkill.job_id.in_(job_ids))
        .all()
    ):
        skills_by_job[js.job_id].append(js)

    for jid, cnt in (
        db.session.query(Application.job_id, func.count(Application.id))
        .filter(Application.job_id.in_(job_ids))
        .group_by(Application.job_id)
        .all()
    ):
        app_counts[jid] = cnt

    return skills_by_job, app_counts


def refresh_candidate_recommendations(
    candidate: CandidateProfile,
    weights: Optional[Dict[str, float]] = None,
    force_recompute: bool = True,
    candidate_skills: Optional[List[CandidateSkill]] = None,
    latest_resume: Optional[Resume] = None,
    resume_loaded: bool = False,
) -> List[Dict]:
    """
    Return active, non-expired jobs ranked by AI match score for a candidate.
    - When force_recompute=False and weights is None (read-only GET requests), reads cached
      MatchingResult rows in bulk and computes only missing matches without rewriting all rows.
    - When force_recompute=True (candidate profile/resume mutations), recomputes all active jobs.
    """
    now = datetime.utcnow()
    active_jobs = (
        Job.query.options(joinedload(Job.recruiter).joinedload(RecruiterProfile.user))
        .filter(Job.is_active == True)
        .order_by(Job.created_at.desc())
        .all()
    )
    eligible_jobs = [j for j in active_jobs if (j.expires_at is None or j.expires_at >= now)]
    needs_custom = weights is not None

    if not eligible_jobs:
        if force_recompute and not needs_custom:
            deleted = MatchingResult.query.filter(MatchingResult.candidate_id == candidate.id).delete(synchronize_session=False)
            if deleted:
                db.session.commit()
        return []

    job_ids = [j.id for j in eligible_jobs]
    deleted_inactive = 0
    if force_recompute and not needs_custom:
        deleted_inactive = MatchingResult.query.filter(
            MatchingResult.candidate_id == candidate.id,
            ~MatchingResult.job_id.in_(job_ids),
        ).delete(synchronize_session=False)

    skills_by_job, app_counts = _bulk_job_metadata(job_ids)

    apps_by_job = {
        a.job_id: a
        for a in Application.query.filter(
            Application.candidate_id == candidate.id,
            Application.job_id.in_(job_ids),
        ).all()
    }
    matches_by_job = {
        m.job_id: m
        for m in MatchingResult.query.filter(
            MatchingResult.candidate_id == candidate.id,
            MatchingResult.job_id.in_(job_ids),
        ).all()
    }

    jobs_to_compute = [
        j for j in eligible_jobs
        if force_recompute or needs_custom or j.id not in matches_by_job
    ]

    cand_payload = None
    dirty = bool(deleted_inactive)
    pending_rows = []
    if jobs_to_compute:
        cand_payload = _build_candidate_payload(
            candidate,
            prefetched_skills=candidate_skills,
            prefetched_latest_resume=latest_resume,
            resume_loaded=resume_loaded,
        )

    recommendations = []
    for job in eligible_jobs:
        app_row = apps_by_job.get(job.id)
        job_skills = skills_by_job.get(job.id, [])
        existing_match = matches_by_job.get(job.id)

        if force_recompute or needs_custom or existing_match is None:
            job_payload = _build_job_payload(job, prefetched_job_skills=job_skills)
            result = compute_match_score(cand_payload, job_payload, custom_weights=weights or DEFAULT_WEIGHTS)
            if not needs_custom:
                row = _upsert_match_row(
                    job.id,
                    candidate.id,
                    result,
                    existing_row=existing_match,
                    application=app_row,
                )
                dirty = True
                match_data = {**result, "id": row.id, "job_id": job.id, "candidate_id": candidate.id}
                if row.id is None:
                    pending_rows.append((match_data, row))
            else:
                match_data = {**result, "id": existing_match.id if existing_match else None, "job_id": job.id, "candidate_id": candidate.id}
        else:
            match_data = existing_match.to_dict()

        job_dict = job.to_dict(
            include_skills=True,
            prefetched_app_count=app_counts.get(job.id, 0),
            prefetched_skills=job_skills,
        )
        recommendations.append({
            "job": job_dict,
            "match": match_data,
            "already_applied": app_row is not None,
            "application_status": app_row.status if app_row else None,
        })

    if dirty:
        if pending_rows:
            db.session.flush()
            for m_dict, row in pending_rows:
                m_dict["id"] = row.id
        db.session.commit()

    recommendations.sort(key=lambda x: x["match"]["overall_score"], reverse=True)
    return recommendations


def get_filtered_jobs_for_candidate(
    candidate: CandidateProfile,
    q: str = "",
    location: str = "",
    job_type: str = "",
) -> List[Dict]:
    """Explore active non-expired jobs using bulk queries and cached matches (no unnecessary commits)."""
    now = datetime.utcnow()
    jobs = (
        Job.query.options(joinedload(Job.recruiter).joinedload(RecruiterProfile.user))
        .filter(Job.is_active == True)
        .order_by(Job.created_at.desc())
        .all()
    )
    active_jobs = [j for j in jobs if not (j.expires_at and j.expires_at < now)]
    if not active_jobs:
        return []

    all_job_ids = [j.id for j in active_jobs]
    skills_by_job, app_counts = _bulk_job_metadata(all_job_ids)

    filtered_jobs = []
    for job in active_jobs:
        job_skills = skills_by_job.get(job.id, [])
        if q:
            haystack = f"{job.title} {job.description} {job.qualifications} {job.department or ''} {job.recruiter.company_name if job.recruiter else ''}".lower()
            skill_str = " ".join([js.skill.name.lower() for js in job_skills if js.skill])
            if q not in haystack and q not in skill_str:
                continue
        if location and location not in (job.location or "").lower():
            continue
        if job_type and job_type != (job.job_type or "").lower():
            continue
        filtered_jobs.append(job)

    if not filtered_jobs:
        return []

    filt_ids = [j.id for j in filtered_jobs]
    apps_by_job = {
        a.job_id: a
        for a in Application.query.filter(
            Application.candidate_id == candidate.id,
            Application.job_id.in_(filt_ids),
        ).all()
    }
    matches_by_job = {
        m.job_id: m
        for m in MatchingResult.query.filter(
            MatchingResult.candidate_id == candidate.id,
            MatchingResult.job_id.in_(filt_ids),
        ).all()
    }

    missing_jobs = [j for j in filtered_jobs if j.id not in matches_by_job]
    cand_payload = _build_candidate_payload(candidate) if missing_jobs else None
    dirty = False
    pending_rows = []

    results = []
    for job in filtered_jobs:
        app_row = apps_by_job.get(job.id)
        job_skills = skills_by_job.get(job.id, [])
        existing_match = matches_by_job.get(job.id)

        if existing_match is None:
            job_payload = _build_job_payload(job, prefetched_job_skills=job_skills)
            result = compute_match_score(cand_payload, job_payload, custom_weights=DEFAULT_WEIGHTS)
            row = _upsert_match_row(job.id, candidate.id, result, application=app_row)
            dirty = True
            match_data = {**result, "id": row.id, "job_id": job.id, "candidate_id": candidate.id}
            if row.id is None:
                pending_rows.append((match_data, row))
        else:
            match_data = existing_match.to_dict()

        results.append({
            "job": job.to_dict(
                include_skills=True,
                prefetched_app_count=app_counts.get(job.id, 0),
                prefetched_skills=job_skills,
            ),
            "match": match_data,
            "already_applied": app_row is not None,
            "application_status": app_row.status if app_row else None,
        })

    if dirty:
        if pending_rows:
            db.session.flush()
            for m_dict, row in pending_rows:
                m_dict["id"] = row.id
        db.session.commit()
    return results


def rank_candidates_for_job(
    job: Job,
    weights: Optional[Dict[str, float]] = None,
    applicants_only: bool = True,
    force_recompute: bool = False,
) -> List[Dict]:
    """
    Rank all eligible applicants (or all candidates) for a specific job using explainable AI scoring.
    Uses bulk eager loading and cached MatchingResults for default weights when present.
    """
    job_skills = (
        JobSkill.query.options(joinedload(JobSkill.skill))
        .filter(JobSkill.job_id == job.id)
        .all()
    )
    job_payload = _build_job_payload(job, prefetched_job_skills=job_skills)

    apps_by_cand: Dict[int, Application] = {}
    if applicants_only:
        applications = (
            Application.query.options(joinedload(Application.candidate).joinedload(CandidateProfile.user))
            .filter(Application.job_id == job.id)
            .all()
        )
        candidates = []
        for a in applications:
            cand = a.candidate
            if not cand or (cand.user and not cand.user.is_active):
                continue
            apps_by_cand[cand.id] = a
            candidates.append(cand)
    else:
        all_cands = CandidateProfile.query.options(joinedload(CandidateProfile.user)).all()
        candidates = [c for c in all_cands if not (c.user and not c.user.is_active)]
        if candidates:
            cand_ids_all = [c.id for c in candidates]
            for a in Application.query.filter(
                Application.job_id == job.id,
                Application.candidate_id.in_(cand_ids_all),
            ).all():
                apps_by_cand[a.candidate_id] = a

    if not candidates:
        return []

    cand_ids = [c.id for c in candidates]

    skills_by_cand: Dict[int, List[CandidateSkill]] = defaultdict(list)
    for cs in (
        CandidateSkill.query.options(joinedload(CandidateSkill.skill))
        .filter(CandidateSkill.candidate_id.in_(cand_ids))
        .all()
    ):
        skills_by_cand[cs.candidate_id].append(cs)

    latest_resume_by_cand: Dict[int, Resume] = {}
    for res in (
        Resume.query.filter(Resume.candidate_id.in_(cand_ids))
        .order_by(Resume.uploaded_at.desc())
        .all()
    ):
        if res.candidate_id not in latest_resume_by_cand:
            latest_resume_by_cand[res.candidate_id] = res

    matches_by_cand = {
        m.candidate_id: m
        for m in MatchingResult.query.filter(
            MatchingResult.job_id == job.id,
            MatchingResult.candidate_id.in_(cand_ids),
        ).all()
    }

    needs_custom = weights is not None
    dirty = False
    pending_rows = []
    ranked = []

    for cand in candidates:
        app_row = apps_by_cand.get(cand.id)
        c_skills = skills_by_cand.get(cand.id, [])
        c_resume = latest_resume_by_cand.get(cand.id)
        existing_match = matches_by_cand.get(cand.id)

        if force_recompute or needs_custom or existing_match is None:
            cand_payload = _build_candidate_payload(
                cand,
                prefetched_skills=c_skills,
                prefetched_latest_resume=c_resume,
                resume_loaded=True,
            )
            result = compute_match_score(cand_payload, job_payload, custom_weights=weights or DEFAULT_WEIGHTS)
            if not needs_custom:
                row = _upsert_match_row(
                    job.id,
                    cand.id,
                    result,
                    existing_row=existing_match,
                    application=app_row,
                )
                dirty = True
                match_data = {**result, "id": row.id, "job_id": job.id, "candidate_id": cand.id}
                if row.id is None:
                    pending_rows.append((match_data, row))
            else:
                match_data = {**result, "id": existing_match.id if existing_match else None, "job_id": job.id, "candidate_id": cand.id}
        else:
            match_data = existing_match.to_dict()

        ranked.append({
            "application_id": app_row.id if app_row else None,
            "application_status": app_row.status if app_row else "not_applied",
            "applied_at": app_row.applied_at.isoformat() if (app_row and app_row.applied_at) else None,
            "candidate": cand.to_dict(
                include_skills=True,
                include_latest_resume=True,
                prefetched_skills=c_skills,
                prefetched_latest_resume=c_resume,
            ),
            "match": match_data,
        })

    if dirty:
        if pending_rows:
            db.session.flush()
            for m_dict, row in pending_rows:
                m_dict["id"] = row.id
        db.session.commit()

    ranked.sort(key=lambda x: x["match"]["overall_score"], reverse=True)
    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx
    return ranked
