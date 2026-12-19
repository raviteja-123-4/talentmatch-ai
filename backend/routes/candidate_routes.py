import os
import json
from datetime import datetime
from flask import Blueprint, request, jsonify, current_app, send_file
from sqlalchemy.orm import joinedload
from werkzeug.utils import secure_filename

from models import (
    db,
    CandidateProfile,
    RecruiterProfile,
    Resume,
    Skill,
    CandidateSkill,
    Job,
    Application,
    MatchingResult,
    Notification,
    InterviewRecord,
    serialize_jobs_bulk,
    serialize_applications_bulk,
)
from utils.auth import role_required, get_current_user, log_activity, create_notification
from utils.storage import resolve_resume_file_path
from ai_engine import (
    parse_resume,
    normalize_skill_name,
    compute_and_store_match,
    refresh_candidate_recommendations,
    get_filtered_jobs_for_candidate,
)

candidate_bp = Blueprint("candidate", __name__, url_prefix="/api/candidate")


def _get_or_create_candidate_profile(user):
    if not user.candidate_profile:
        prof = CandidateProfile(user_id=user.id, headline="Candidate")
        db.session.add(prof)
        db.session.commit()
        return prof
    return user.candidate_profile


def _sync_candidate_skills(candidate_id: int, skill_names: list, source: str = "manual_verified"):
    """Synchronize candidate_skills rows with normalized skills from the skills dictionary."""
    if skill_names is None:
        return
    CandidateSkill.query.filter_by(candidate_id=candidate_id).delete()
    seen = set()
    for raw in skill_names:
        if isinstance(raw, dict):
            name_raw = raw.get("skill_name") or raw.get("name") or ""
            proficiency = raw.get("proficiency", "Intermediate")
            years_used = float(raw.get("years_used") or 1.0)
        else:
            name_raw = str(raw)
            proficiency = "Intermediate"
            years_used = 1.0

        canon = normalize_skill_name(name_raw)
        if not canon or canon.lower() in seen:
            continue
        seen.add(canon.lower())

        skill_row = Skill.query.filter_by(normalized_name=canon.lower()).first()
        if not skill_row:
            skill_row = Skill(name=canon, normalized_name=canon.lower(), category="Technical")
            db.session.add(skill_row)
            db.session.flush()

        cs = CandidateSkill(
            candidate_id=candidate_id,
            skill_id=skill_row.id,
            proficiency=proficiency,
            years_used=years_used,
            source=source,
        )
        db.session.add(cs)
    db.session.commit()


@candidate_bp.route("/dashboard", methods=["GET"])
@role_required("candidate")
def dashboard():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    latest_resume = cand.resumes.order_by(Resume.uploaded_at.desc()).first()
    cand_skills = (
        CandidateSkill.query.options(joinedload(CandidateSkill.skill))
        .filter(CandidateSkill.candidate_id == cand.id)
        .all()
    )
    apps = (
        Application.query.options(
            joinedload(Application.job).joinedload(Job.recruiter),
            joinedload(Application.candidate).joinedload(CandidateProfile.user),
        )
        .filter(Application.candidate_id == cand.id)
        .order_by(Application.applied_at.desc())
        .all()
    )
    unread_count = Notification.query.filter_by(user_id=user.id, is_read=False).count()

    # Read cached AI matches without recomputing/rewriting DB on read-only dashboard navigation
    recs = refresh_candidate_recommendations(
        cand,
        force_recompute=False,
        candidate_skills=cand_skills,
        latest_resume=latest_resume,
        resume_loaded=True,
    )
    top_recs = recs[:4]
    avg_match = round(sum(r["match"]["overall_score"] for r in recs) / len(recs), 1) if recs else 0.0

    status_counts = {}
    for a in apps:
        status_counts[a.status] = status_counts.get(a.status, 0) + 1

    interviews = (
        InterviewRecord.query.options(
            joinedload(InterviewRecord.candidate).joinedload(CandidateProfile.user),
            joinedload(InterviewRecord.recruiter).joinedload(RecruiterProfile.user),
            joinedload(InterviewRecord.application).joinedload(Application.job),
        )
        .filter(InterviewRecord.candidate_id == cand.id)
        .order_by(InterviewRecord.scheduled_at.asc())
        .all()
    )

    return jsonify({
        "profile": cand.to_dict(
            include_skills=True,
            include_latest_resume=True,
            prefetched_skills=cand_skills,
            prefetched_latest_resume=latest_resume,
        ),
        "stats": {
            "total_applications": len(apps),
            "shortlisted_count": status_counts.get("shortlisted", 0),
            "interview_count": len(interviews),
            "skills_count": len(cand_skills),
            "avg_match_score": avg_match,
            "unread_notifications": unread_count,
            "has_resume": latest_resume is not None,
            "resume_verified": bool(latest_resume and latest_resume.is_verified),
        },
        "top_recommendations": top_recs,
        "recent_applications": serialize_applications_bulk(apps[:5], include_match=True),
        "upcoming_interviews": [iv.to_dict() for iv in interviews[:5]],
    }), 200


@candidate_bp.route("/profile", methods=["GET"])
@role_required("candidate")
def get_profile():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    return jsonify(cand.to_dict(include_skills=True, include_latest_resume=True)), 200


@candidate_bp.route("/profile", methods=["PUT"])
@role_required("candidate")
def update_profile():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    data = request.get_json() or {}

    if data.get("full_name"):
        user.full_name = data["full_name"].strip()

    for field in ["phone", "location", "headline", "summary", "education_level", "education_details", "desired_role", "portfolio_url"]:
        if field in data:
            setattr(cand, field, data[field])

    if "years_experience" in data and data["years_experience"] is not None:
        try:
            exp_val = float(data["years_experience"])
        except (TypeError, ValueError):
            return jsonify({"error": "years_experience must be a valid number"}), 400
        if exp_val < 0 or exp_val > 70:
            return jsonify({"error": "years_experience must be between 0 and 70"}), 400
        cand.years_experience = exp_val

    db.session.commit()

    if "skills" in data and isinstance(data["skills"], list):
        _sync_candidate_skills(cand.id, data["skills"], source="manual_verified")

    # Refresh AI recommendations whenever candidate profile changes
    refresh_candidate_recommendations(cand)
    log_activity(user.id, "PROFILE_UPDATED", "candidate_profile", cand.id, "Candidate updated profile and refreshed AI recommendations")

    return jsonify({
        "message": "Profile updated and AI recommendations refreshed",
        "profile": cand.to_dict(include_skills=True, include_latest_resume=True),
    }), 200


@candidate_bp.route("/resume", methods=["GET"])
@role_required("candidate")
def get_resumes():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    resumes = cand.resumes.order_by(Resume.uploaded_at.desc()).all()
    return jsonify([r.to_dict(include_raw_text=True) for r in resumes]), 200


@candidate_bp.route("/resume/upload", methods=["POST"])
@role_required("candidate")
def upload_resume():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)

    if "file" not in request.files:
        return jsonify({"error": "No PDF file part in request"}), 400
    file = request.files["file"]
    if not file or not file.filename:
        return jsonify({"error": "No file selected"}), 400
    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF resumes are supported"}), 400

    safe_name = secure_filename(file.filename)
    if not safe_name or not safe_name.lower().endswith(".pdf"):
        return jsonify({"error": "Invalid PDF filename"}), 400

    # Verify PDF magic header (%PDF-) before persisting file to disk
    header = file.stream.read(5)
    file.stream.seek(0)
    if header != b"%PDF-":
        return jsonify({"error": "Invalid PDF file signature. Please upload a genuine PDF document."}), 400

    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    unique_name = f"cand_{cand.id}_{int(datetime.utcnow().timestamp())}_{safe_name}"
    save_path = os.path.join(upload_dir, unique_name)
    file.save(save_path)

    # Parse PDF via PyMuPDF AI Engine; clean up disk file if extraction fails
    try:
        db_skill_names = [s.name for s in Skill.query.all()]
        parsed = parse_resume(save_path, extra_skill_names=db_skill_names)
        if not (parsed.get("raw_text") or "").strip():
            raise ValueError("Uploaded PDF contains no extractable text.")
    except Exception as e:
        if os.path.exists(save_path):
            try:
                os.remove(save_path)
            except OSError:
                pass
        return jsonify({"error": f"Failed to extract text from PDF: {str(e)}"}), 400

    resume_row = Resume(
        candidate_id=cand.id,
        file_name=safe_name,
        file_path=save_path,
        raw_text=parsed["raw_text"],
        extracted_email=parsed["extracted_email"],
        extracted_phone=parsed["extracted_phone"],
        extracted_education=parsed["extracted_education"],
        extracted_experience_years=parsed["extracted_experience_years"],
        extracted_skills_json=json.dumps(parsed["extracted_skills"]),
        is_verified=False,
    )
    db.session.add(resume_row)

    # Auto-populate missing profile attributes responsibly (without overriding verified user edits unless empty)
    if not cand.phone and parsed["extracted_phone"]:
        cand.phone = parsed["extracted_phone"]
    if (cand.years_experience is None or cand.years_experience == 0) and parsed["extracted_experience_years"]:
        cand.years_experience = parsed["extracted_experience_years"]
    if not cand.education_level and parsed["extracted_education"]:
        cand.education_level = parsed["extracted_education"]

    db.session.commit()

    # Save extracted skills into candidate_skills (preserving existing manual skills if merged or updating)
    existing_manual = [
        {"skill_name": cs.skill.name, "proficiency": cs.proficiency, "years_used": cs.years_used}
        for cs in cand.skills.all()
        if cs.source == "manual_verified" and cs.skill
    ]
    combined = existing_manual + [
        {"skill_name": s, "proficiency": "Intermediate", "years_used": 1.0}
        for s in parsed["extracted_skills"]
    ]
    _sync_candidate_skills(cand.id, combined, source="resume_extracted")

    refresh_candidate_recommendations(cand)
    log_activity(user.id, "RESUME_UPLOADED", "resume", resume_row.id, f"Uploaded and parsed PDF resume '{safe_name}' ({len(parsed['extracted_skills'])} skills found)")

    return jsonify({
        "message": "Resume uploaded and parsed successfully. Please verify extracted details.",
        "resume": resume_row.to_dict(include_raw_text=True),
        "profile": cand.to_dict(include_skills=True, include_latest_resume=False),
    }), 201


@candidate_bp.route("/resume/<int:resume_id>/verify", methods=["PUT"])
@role_required("candidate")
def verify_resume_data(resume_id):
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    resume_row = Resume.query.filter_by(id=resume_id, candidate_id=cand.id).first()
    if not resume_row:
        return jsonify({"error": "Resume not found"}), 404

    data = request.get_json() or {}
    if "extracted_email" in data:
        resume_row.extracted_email = data["extracted_email"]
    if "extracted_phone" in data:
        resume_row.extracted_phone = data["extracted_phone"]
        if data["extracted_phone"]:
            cand.phone = data["extracted_phone"]
    if "extracted_education" in data:
        resume_row.extracted_education = data["extracted_education"]
        if data["extracted_education"]:
            cand.education_level = data["extracted_education"]
    if "extracted_experience_years" in data and data["extracted_experience_years"] is not None:
        try:
            exp_val = float(data["extracted_experience_years"])
        except (TypeError, ValueError):
            return jsonify({"error": "extracted_experience_years must be a valid number"}), 400
        if exp_val < 0 or exp_val > 70:
            return jsonify({"error": "extracted_experience_years must be between 0 and 70"}), 400
        resume_row.extracted_experience_years = exp_val
        cand.years_experience = exp_val
    if "extracted_skills" in data and isinstance(data["extracted_skills"], list):
        norm_skills = [normalize_skill_name(s) for s in data["extracted_skills"] if s and str(s).strip()]
        resume_row.extracted_skills_json = json.dumps(norm_skills)
        _sync_candidate_skills(cand.id, norm_skills, source="manual_verified")

    resume_row.is_verified = True
    db.session.commit()

    refresh_candidate_recommendations(cand)
    log_activity(user.id, "RESUME_VERIFIED", "resume", resume_row.id, "Verified extracted resume fields & refreshed AI matches")

    return jsonify({
        "message": "Extracted resume information verified and saved",
        "resume": resume_row.to_dict(include_raw_text=True),
        "profile": cand.to_dict(include_skills=True),
    }), 200


@candidate_bp.route("/resume/<int:resume_id>/preview", methods=["GET"])
@role_required("candidate")
def preview_resume_pdf(resume_id):
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    resume_row = Resume.query.filter_by(id=resume_id, candidate_id=cand.id).first()
    resolved_path = resolve_resume_file_path(resume_row)
    if not resume_row or not resolved_path:
        return jsonify({"error": "Resume PDF file not found on server"}), 404
    return send_file(resolved_path, mimetype="application/pdf", as_attachment=False, download_name=resume_row.file_name)


@candidate_bp.route("/jobs", methods=["GET"])
@role_required("candidate")
def explore_jobs():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)

    q = (request.args.get("q") or "").strip().lower()
    location = (request.args.get("location") or "").strip().lower()
    job_type = (request.args.get("job_type") or "").strip().lower()

    results = get_filtered_jobs_for_candidate(cand, q=q, location=location, job_type=job_type)
    return jsonify(results), 200


@candidate_bp.route("/jobs/<int:job_id>", methods=["GET"])
@role_required("candidate")
def get_job_details(job_id):
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    job = Job.query.options(joinedload(Job.recruiter)).get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404

    app_row = Application.query.filter_by(job_id=job.id, candidate_id=cand.id).first()
    cached_match = MatchingResult.query.filter_by(job_id=job.id, candidate_id=cand.id).first()
    if cached_match:
        match_data = cached_match.to_dict()
    else:
        match_data = compute_and_store_match(job, cand, application=app_row, commit=True)

    return jsonify({
        "job": serialize_jobs_bulk([job], include_skills=True)[0],
        "match": match_data,
        "already_applied": app_row is not None,
        "application": app_row.to_dict(include_match=False) if app_row else None,
    }), 200


@candidate_bp.route("/recommendations", methods=["GET"])
@role_required("candidate")
def ai_recommendations():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    force = request.args.get("refresh", "false").lower() == "true"
    recs = refresh_candidate_recommendations(cand, force_recompute=force)
    return jsonify(recs), 200


@candidate_bp.route("/matching-results", methods=["GET"])
@role_required("candidate")
def get_matching_results():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    force = request.args.get("refresh", "false").lower() == "true"
    recs = refresh_candidate_recommendations(cand, force_recompute=force)
    return jsonify(recs), 200


@candidate_bp.route("/jobs/<int:job_id>/apply", methods=["POST"])
@role_required("candidate")
def apply_to_job(job_id):
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    job = Job.query.get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    if not job.is_active or job.is_expired:
        return jsonify({"error": "This job posting is closed or expired"}), 400

    existing = Application.query.filter_by(job_id=job.id, candidate_id=cand.id).first()
    if existing:
        return jsonify({"error": "You have already applied to this position"}), 409

    data = request.get_json() or {}
    latest_resume = cand.resumes.order_by(Resume.uploaded_at.desc()).first()
    resume_id = data.get("resume_id") or (latest_resume.id if latest_resume else None)

    app_row = Application(
        job_id=job.id,
        candidate_id=cand.id,
        resume_id=resume_id,
        status="applied",
        cover_note=data.get("cover_note", ""),
    )
    db.session.add(app_row)
    db.session.commit()

    match_data = compute_and_store_match(job, cand, application=app_row, commit=True)

    # Notify recruiter & candidate (real SMTP email only sent when configured)
    if job.recruiter and job.recruiter.user_id:
        create_notification(
            job.recruiter.user_id,
            "New Candidate Application",
            f"{user.full_name} applied for '{job.title}' (AI Match Score: {match_data['overall_score']}%).",
            "info",
            f"/recruiter/applications",
            send_email=True,
        )

    cand_email_res = create_notification(
        user.id,
        "Application Submitted",
        f"Your application for '{job.title}' at {job.recruiter.company_name if job.recruiter else 'Company'} has been submitted.",
        "success",
        f"/candidate/applications",
        send_email=True,
    )

    log_activity(user.id, "JOB_APPLIED", "application", app_row.id, f"Candidate applied for job #{job.id} ({job.title})")

    return jsonify({
        "message": "Application submitted successfully",
        "application": app_row.to_dict(include_match=True),
        "email_notification": cand_email_res,
    }), 201


@candidate_bp.route("/applications", methods=["GET"])
@role_required("candidate")
def my_applications():
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    apps = (
        Application.query.options(
            joinedload(Application.job).joinedload(Job.recruiter),
            joinedload(Application.candidate).joinedload(CandidateProfile.user),
        )
        .filter(Application.candidate_id == cand.id)
        .order_by(Application.applied_at.desc())
        .all()
    )
    return jsonify(serialize_applications_bulk(apps, include_match=True)), 200


@candidate_bp.route("/applications/<int:app_id>", methods=["GET"])
@role_required("candidate")
def track_application(app_id):
    user = get_current_user()
    cand = _get_or_create_candidate_profile(user)
    app_row = Application.query.filter_by(id=app_id, candidate_id=cand.id).first()
    if not app_row:
        return jsonify({"error": "Application not found"}), 404
    res = app_row.to_dict(include_match=True)
    res["job"] = app_row.job.to_dict(include_skills=True) if app_row.job else None
    return jsonify(res), 200


@candidate_bp.route("/notifications", methods=["GET"])
@role_required("candidate")
def get_notifications():
    user = get_current_user()
    notifs = Notification.query.filter_by(user_id=user.id).order_by(Notification.created_at.desc()).all()
    return jsonify([n.to_dict() for n in notifs]), 200


@candidate_bp.route("/notifications/<int:notif_id>/read", methods=["PUT"])
@role_required("candidate")
def mark_notification_read(notif_id):
    user = get_current_user()
    n = Notification.query.filter_by(id=notif_id, user_id=user.id).first()
    if not n:
        return jsonify({"error": "Notification not found"}), 404
    n.is_read = True
    db.session.commit()
    return jsonify(n.to_dict()), 200


@candidate_bp.route("/notifications/read-all", methods=["PUT"])
@role_required("candidate")
def mark_all_notifications_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "All notifications marked as read"}), 200
