from flask import Blueprint, request, jsonify
from sqlalchemy import func
from sqlalchemy.orm import joinedload
from models import (
    db,
    User,
    CandidateProfile,
    CandidateSkill,
    RecruiterProfile,
    Job,
    JobSkill,
    Application,
    MatchingResult,
    InterviewRecord,
    ActivityLog,
    Skill,
    serialize_candidates_bulk,
    serialize_jobs_bulk,
    serialize_applications_bulk,
)
from utils.auth import role_required, get_current_user, log_activity

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.route("/dashboard", methods=["GET"])
@role_required("admin")
def dashboard():
    total_users = User.query.count()
    total_candidates = CandidateProfile.query.count()
    total_recruiters = RecruiterProfile.query.count()
    total_jobs = Job.query.count()
    active_jobs = Job.query.filter_by(is_active=True).count()
    total_applications = Application.query.count()
    total_interviews = InterviewRecord.query.count()
    total_skills = Skill.query.count()
    recent_logs = ActivityLog.query.order_by(ActivityLog.created_at.desc()).limit(10).all()

    return jsonify({
        "stats": {
            "total_users": total_users,
            "total_candidates": total_candidates,
            "total_recruiters": total_recruiters,
            "total_jobs": total_jobs,
            "active_jobs": active_jobs,
            "total_applications": total_applications,
            "total_interviews": total_interviews,
            "total_skills": total_skills,
        },
        "recent_activity": [l.to_dict() for l in recent_logs],
    }), 200


@admin_bp.route("/users", methods=["GET"])
@role_required("admin")
def list_users():
    role_filter = request.args.get("role")
    q = (request.args.get("q") or "").strip().lower()
    query = User.query
    if role_filter:
        query = query.filter_by(role=role_filter)
    users = query.order_by(User.created_at.desc()).all()
    if q:
        users = [u for u in users if q in u.full_name.lower() or q in u.email.lower()]
    return jsonify([u.to_dict() for u in users]), 200


@admin_bp.route("/users/<int:user_id>/toggle-status", methods=["PUT"])
@role_required("admin")
def toggle_user_status(user_id):
    admin = get_current_user()
    target = User.query.get(user_id)
    if not target:
        return jsonify({"error": "User not found"}), 404
    if target.id == admin.id:
        return jsonify({"error": "You cannot deactivate your own admin account"}), 400

    target.is_active = not target.is_active
    db.session.commit()
    action = "USER_ACTIVATED" if target.is_active else "USER_DEACTIVATED"
    log_activity(admin.id, action, "user", target.id, f"{action} for {target.email}")
    return jsonify({"message": f"User status updated", "user": target.to_dict()}), 200


@admin_bp.route("/candidates", methods=["GET"])
@role_required("admin")
def list_candidates():
    candidates = CandidateProfile.query.options(joinedload(CandidateProfile.user)).all()
    return jsonify(serialize_candidates_bulk(candidates, include_skills=True, include_latest_resume=True)), 200


@admin_bp.route("/recruiters", methods=["GET"])
@role_required("admin")
def list_recruiters():
    recruiters = RecruiterProfile.query.options(joinedload(RecruiterProfile.user)).all()
    return jsonify([r.to_dict() for r in recruiters]), 200


@admin_bp.route("/recruiters/<int:recruiter_id>/verify", methods=["PUT"])
@role_required("admin")
def toggle_recruiter_verification(recruiter_id):
    admin = get_current_user()
    rec = RecruiterProfile.query.get(recruiter_id)
    if not rec:
        return jsonify({"error": "Recruiter not found"}), 404
    rec.verified = not rec.verified
    db.session.commit()
    log_activity(admin.id, "RECRUITER_VERIFICATION_TOGGLED", "recruiter_profile", rec.id, f"Verified={rec.verified} for {rec.company_name}")
    return jsonify({"message": "Recruiter verification updated", "recruiter": rec.to_dict()}), 200


@admin_bp.route("/jobs", methods=["GET"])
@role_required("admin")
def list_all_jobs():
    jobs = Job.query.options(joinedload(Job.recruiter).joinedload(RecruiterProfile.user)).order_by(Job.created_at.desc()).all()
    return jsonify(serialize_jobs_bulk(jobs, include_skills=True)), 200


@admin_bp.route("/jobs/<int:job_id>/toggle", methods=["PUT"])
@role_required("admin")
def toggle_job_active(job_id):
    admin = get_current_user()
    job = Job.query.get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    job.is_active = not job.is_active
    db.session.commit()
    log_activity(admin.id, "ADMIN_JOB_TOGGLED", "job", job.id, f"Set is_active={job.is_active} for '{job.title}'")
    return jsonify({"message": "Job status toggled", "job": job.to_dict(include_skills=True)}), 200


@admin_bp.route("/jobs/<int:job_id>", methods=["DELETE"])
@role_required("admin")
def delete_job(job_id):
    admin = get_current_user()
    job = Job.query.get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    title = job.title
    db.session.delete(job)
    db.session.commit()
    log_activity(admin.id, "ADMIN_JOB_DELETED", "job", job_id, f"Admin deleted job '{title}'")
    return jsonify({"message": "Job removed"}), 200


@admin_bp.route("/applications", methods=["GET"])
@role_required("admin")
def list_all_applications():
    apps = (
        Application.query.options(
            joinedload(Application.job).joinedload(Job.recruiter),
            joinedload(Application.candidate).joinedload(CandidateProfile.user),
        )
        .order_by(Application.applied_at.desc())
        .all()
    )
    return jsonify(serialize_applications_bulk(apps, include_match=True)), 200


@admin_bp.route("/analytics", methods=["GET"])
@role_required("admin")
def platform_analytics():
    role_counts = {
        r: cnt
        for r, cnt in db.session.query(User.role, func.count(User.id)).group_by(User.role).all()
    }
    users_by_role = [
        {"role": r.title(), "count": role_counts.get(r, 0)}
        for r in ["candidate", "recruiter", "admin"]
    ]

    app_counts = {
        st: cnt
        for st, cnt in db.session.query(Application.status, func.count(Application.id)).group_by(Application.status).all()
    }
    apps_by_status = [
        {"status": st.replace("_", " ").title(), "count": app_counts.get(st, 0)}
        for st in ["applied", "under_review", "shortlisted", "interview_scheduled", "hired", "rejected"]
    ]

    avg_val = db.session.query(func.avg(MatchingResult.overall_score)).scalar()
    avg_match = round(float(avg_val), 2) if avg_val is not None else 0.0

    # Top demanded skills across jobs using grouped SQL counts instead of 2*N queries
    req_counts = {
        sid: cnt
        for sid, cnt in db.session.query(JobSkill.skill_id, func.count(JobSkill.id)).group_by(JobSkill.skill_id).all()
    }
    cand_counts = {
        sid: cnt
        for sid, cnt in db.session.query(CandidateSkill.skill_id, func.count(CandidateSkill.id)).group_by(CandidateSkill.skill_id).all()
    }
    skill_demand = []
    for sk in Skill.query.all():
        rc = req_counts.get(sk.id, 0)
        cc = cand_counts.get(sk.id, 0)
        if rc > 0 or cc > 0:
            skill_demand.append({
                "skill": sk.name,
                "job_demand": rc,
                "candidate_supply": cc,
            })
    skill_demand.sort(key=lambda x: x["job_demand"], reverse=True)

    return jsonify({
        "users_by_role": users_by_role,
        "applications_by_status": apps_by_status,
        "avg_match_score": avg_match,
        "top_skills": skill_demand[:10],
        "fairness_audit": {
            "protected_attributes_excluded": ["gender", "religion", "caste", "age", "photograph"],
            "ai_decision_policy": "Human-in-the-loop Advisory Only (No Auto-Hire/Reject)",
            "scoring_weights_default": {"skills": "50%", "experience": "20%", "education": "10%", "text_similarity": "20%"},
        },
    }), 200


@admin_bp.route("/activity", methods=["GET"])
@role_required("admin")
def activity_monitoring():
    limit = request.args.get("limit", default=100, type=int)
    logs = ActivityLog.query.options(joinedload(ActivityLog.user)).order_by(ActivityLog.created_at.desc()).limit(limit).all()
    return jsonify([l.to_dict() for l in logs]), 200
