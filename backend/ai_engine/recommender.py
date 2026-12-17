"""
AI Job Recommendation & Candidate Ranking Service Layer.
Coordinates MySQL database entities with `ai_engine.matcher`.
"""

import json
from datetime import datetime
from typing import Dict, List, Optional

from models import db, Job, CandidateProfile, Resume, Application, MatchingResult
from .matcher import compute_match_score, DEFAULT_WEIGHTS


def _build_candidate_payload(candidate: CandidateProfile) -> Dict:
    latest_resume = candidate.resumes.order_by(Resume.uploaded_at.desc()).first()
    verified_skills = [cs.skill.name for cs in candidate.skills.all() if cs.skill]

    # Also include extracted skills from latest resume if candidate hasn't added CandidateSkills yet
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


def _build_job_payload(job: Job) -> Dict:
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
            for js in job.required_skills.all()
            if js.skill
        ],
    }


def compute_and_store_match(
    job: Job,
    candidate: CandidateProfile,
    weights: Optional[Dict[str, float]] = None,
    application: Optional[Application] = None,
    commit: bool = True,
) -> Dict:
    cand_payload = _build_candidate_payload(candidate)
    job_payload = _build_job_payload(job)
    result = compute_match_score(cand_payload, job_payload, custom_weights=weights or DEFAULT_WEIGHTS)

    match_row = MatchingResult.query.filter_by(job_id=job.id, candidate_id=candidate.id).first()
    if not match_row:
        match_row = MatchingResult(job_id=job.id, candidate_id=candidate.id)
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

    if commit:
        db.session.commit()

    return {
        **result,
        "id": match_row.id,
        "job_id": job.id,
        "candidate_id": candidate.id,
    }


def refresh_candidate_recommendations(
    candidate: CandidateProfile,
    weights: Optional[Dict[str, float]] = None,
) -> List[Dict]:
    """
    Recommend active, non-expired jobs ranked by AI match score for the given candidate.
    """
    now = datetime.utcnow()
    active_jobs = Job.query.filter(Job.is_active == True).all()
    eligible_jobs = [j for j in active_jobs if (j.expires_at is None or j.expires_at >= now)]

    recommendations = []
    for job in eligible_jobs:
        app_row = Application.query.filter_by(job_id=job.id, candidate_id=candidate.id).first()
        match_data = compute_and_store_match(job, candidate, weights=weights, application=app_row, commit=False)
        job_dict = job.to_dict(include_skills=True)
        recommendations.append({
            "job": job_dict,
            "match": match_data,
            "already_applied": app_row is not None,
            "application_status": app_row.status if app_row else None,
        })

    db.session.commit()
    recommendations.sort(key=lambda x: x["match"]["overall_score"], reverse=True)
    return recommendations


def rank_candidates_for_job(
    job: Job,
    weights: Optional[Dict[str, float]] = None,
    applicants_only: bool = True,
) -> List[Dict]:
    """
    Rank all eligible applicants (or all candidates) for a specific job using explainable AI scoring.
    Note: AI ranking assists human recruiters and never auto-hires or auto-rejects.
    """
    ranked = []
    if applicants_only:
        applications = Application.query.filter_by(job_id=job.id).all()
        for app_row in applications:
            cand = app_row.candidate
            if not cand or (cand.user and not cand.user.is_active):
                continue
            match_data = compute_and_store_match(job, cand, weights=weights, application=app_row, commit=False)
            ranked.append({
                "application_id": app_row.id,
                "application_status": app_row.status,
                "applied_at": app_row.applied_at.isoformat() if app_row.applied_at else None,
                "candidate": cand.to_dict(include_skills=True, include_latest_resume=True),
                "match": match_data,
            })
    else:
        candidates = CandidateProfile.query.all()
        for cand in candidates:
            if cand.user and not cand.user.is_active:
                continue
            app_row = Application.query.filter_by(job_id=job.id, candidate_id=cand.id).first()
            match_data = compute_and_store_match(job, cand, weights=weights, application=app_row, commit=False)
            ranked.append({
                "application_id": app_row.id if app_row else None,
                "application_status": app_row.status if app_row else "not_applied",
                "applied_at": app_row.applied_at.isoformat() if (app_row and app_row.applied_at) else None,
                "candidate": cand.to_dict(include_skills=True, include_latest_resume=True),
                "match": match_data,
            })

    db.session.commit()
    ranked.sort(key=lambda x: x["match"]["overall_score"], reverse=True)
    for idx, item in enumerate(ranked, start=1):
        item["rank"] = idx
    return ranked
