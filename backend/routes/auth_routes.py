import hmac
import os
from urllib.parse import urlparse
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from models import db, User, CandidateProfile, RecruiterProfile, Skill, InterviewRecord
from utils.auth import get_current_user, log_activity, create_notification

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

DEV_DEMO_EMAIL_BY_ROLE = {
    "candidate": "candidate@talentmatch.ai",
    "recruiter": "recruiter@talentmatch.ai",
    "admin": "admin@talentmatch.ai",
}


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "candidate").strip().lower()

    if not full_name or not email or not password:
        return jsonify({"error": "Full name, email, and password are required"}), 400
    if "@" not in email or "." not in email.split("@", 1)[-1]:
        return jsonify({"error": "Please provide a valid email address"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400
    if role not in ("candidate", "recruiter"):
        return jsonify({"error": "Self-registration is allowed only for candidate or recruiter roles"}), 400

    years_exp = 0.0
    if role == "candidate" and data.get("years_experience") not in (None, ""):
        try:
            years_exp = float(data.get("years_experience"))
        except (TypeError, ValueError):
            return jsonify({"error": "years_experience must be a valid number"}), 400
        if years_exp < 0 or years_exp > 70:
            return jsonify({"error": "years_experience must be between 0 and 70"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists"}), 409

    user = User(full_name=full_name, email=email, role=role, is_active=True)
    user.set_password(password)

    try:
        db.session.add(user)
        db.session.flush()

        if role == "candidate":
            profile = CandidateProfile(
                user_id=user.id,
                phone=(data.get("phone") or "").strip()[:40],
                location=(data.get("location") or "").strip()[:120],
                headline=(data.get("headline") or "Aspiring Software Professional").strip()[:200],
                desired_role=(data.get("desired_role") or "").strip()[:150],
                years_experience=years_exp,
                education_level=(data.get("education_level") or "Bachelor").strip()[:100],
            )
            db.session.add(profile)
        else:
            company_name = (data.get("company_name") or "").strip()[:180]
            if not company_name:
                company_name = f"{full_name}'s Organization"[:180]
            profile = RecruiterProfile(
                user_id=user.id,
                company_name=company_name,
                designation=(data.get("designation") or "Talent Acquisition Specialist").strip()[:120],
                industry=(data.get("industry") or "Information Technology").strip()[:120],
                location=(data.get("location") or "Remote").strip()[:120],
                verified=True,
            )
            db.session.add(profile)

        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "An account with this email already exists"}), 409
    except SQLAlchemyError as exc:
        db.session.rollback()
        print(f"[Register DB Error] role={role} error_type={type(exc).__name__}", flush=True)
        return jsonify({"error": "Unable to complete registration due to a database error. Please try again."}), 500

    log_activity(user.id, "USER_REGISTERED", "user", user.id, f"Registered new {role} account")
    create_notification(
        user.id,
        "Welcome to TalentMatch AI",
        f"Your {role} account is ready. Complete your profile to unlock AI matching features.",
        "success",
        f"/{role}/profile",
    )

    access_token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({
        "message": "Registration successful",
        "access_token": access_token,
        "user": user.to_dict(),
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    selected_role = (data.get("role") or "").strip().lower()

    if not email or not password:
        return jsonify({"error": "Please enter both your email address and password."}), 400

    if selected_role and selected_role not in ("candidate", "recruiter", "admin"):
        return jsonify({"error": "Invalid role selected. Choose Candidate, Recruiter, or Admin."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password. Please check your credentials and try again."}), 401

    if not user.is_active:
        return jsonify({"error": "Your account has been deactivated. Contact the platform administrator."}), 403

    if selected_role and user.role != selected_role:
        log_activity(
            user.id,
            "LOGIN_ROLE_MISMATCH",
            "user",
            user.id,
            f"Attempted login under '{selected_role}' tab for '{user.role}' account ({email})",
        )
        return jsonify({
            "error": f"Role mismatch: this account is registered as a {user.role.title()}. Please select the {user.role.title()} role to sign in."
        }), 403

    access_token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    log_activity(user.id, "USER_LOGIN", "user", user.id, f"{user.role} logged in")

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": user.to_dict(),
    }), 200


@auth_bp.route("/demo-login", methods=["POST"])
def demo_login():
    """
    Development-only one-click demo authentication against seeded MySQL users.
    Strictly disabled when ENABLE_DEMO_LOGIN is False (e.g., production).
    """
    if not current_app.config.get("ENABLE_DEMO_LOGIN", False):
        return jsonify({"error": "Demo login is disabled outside local development."}), 403

    data = request.get_json(silent=True) or {}
    role = (data.get("role") or "").strip().lower()
    if role not in DEV_DEMO_EMAIL_BY_ROLE:
        return jsonify({"error": "Invalid demo role. Choose candidate, recruiter, or admin."}), 400

    demo_email = DEV_DEMO_EMAIL_BY_ROLE[role]
    user = User.query.filter_by(email=demo_email, role=role).first()
    if not user:
        return jsonify({"error": f"Development demo account for {role} is not seeded in the database."}), 404

    if not user.is_active:
        return jsonify({"error": f"Demo {role} account is currently deactivated."}), 403

    access_token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    log_activity(user.id, "DEMO_USER_LOGIN", "user", user.id, f"Development demo login as {user.role} ({demo_email})")

    return jsonify({
        "message": f"Signed in with development {role} demo account",
        "access_token": access_token,
        "user": user.to_dict(),
    }), 200


@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    user = User.query.filter_by(email=email).first()
    if user:
        log_activity(user.id, "PASSWORD_RESET_REQUESTED", "user", user.id, f"Password reset requested for {email}")
        create_notification(
            user.id,
            "Password Reset Requested",
            "A password reset request was recorded for your account. Update your password in Account Settings or contact an Admin.",
            "info",
            f"/{user.role}/settings" if user.role == "candidate" else f"/{user.role}/dashboard",
        )
    else:
        log_activity(None, "PASSWORD_RESET_REQUESTED", "user", None, f"Password reset requested for unrecognized email: {email}")

    return jsonify({
        "message": "If an account exists for that email, a password reset notice has been logged. Please contact your administrator or sign in to Account Settings to change your password."
    }), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found"}), 404
    res = user.to_dict()
    if user.role == "candidate" and user.candidate_profile:
        res["profile"] = user.candidate_profile.to_dict(include_skills=True, include_latest_resume=True)
    elif user.role == "recruiter" and user.recruiter_profile:
        res["profile"] = user.recruiter_profile.to_dict()
    return jsonify(res), 200


@auth_bp.route("/change-password", methods=["POST"])
@jwt_required()
def change_password():
    user = get_current_user()
    data = request.get_json() or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""

    if not user.check_password(current_pw):
        return jsonify({"error": "Current password is incorrect"}), 400
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters"}), 400

    user.set_password(new_pw)
    db.session.commit()
    log_activity(user.id, "PASSWORD_CHANGED", "user", user.id, "User changed account password")
    return jsonify({"message": "Password updated successfully"}), 200


@auth_bp.route("/skills", methods=["GET"])
def list_public_skills():
    skills = Skill.query.order_by(Skill.name.asc()).all()
    return jsonify([s.to_dict() for s in skills]), 200


@auth_bp.route("/contact", methods=["POST"])
def submit_contact():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    subject = (data.get("subject") or "").strip()
    message = (data.get("message") or "").strip()

    if not name or not email or not message:
        return jsonify({"error": "Name, email, and message are required"}), 400

    log_activity(None, "CONTACT_INQUIRY", "contact", None, f"From {name} ({email}): {subject} - {message[:150]}")
    return jsonify({"message": "Thank you for contacting us! Our team will respond shortly."}), 201


@auth_bp.route("/interviews/<int:interview_id>/access", methods=["GET"])
@jwt_required()
def get_interview_room_access(interview_id):
    """
    Protected interview meeting access endpoint.
    Validates that ONLY the assigned candidate OR the job-owning recruiter can access the meeting room.
    Never automatically marks an interview as completed when accessed.
    """
    user = get_current_user()
    if not user or not user.is_active:
        return jsonify({"error": "Authentication required"}), 401

    iv = InterviewRecord.query.get(interview_id)
    if not iv:
        return jsonify({"error": "Interview record not found"}), 404

    is_assigned_candidate = (
        user.role == "candidate"
        and user.candidate_profile is not None
        and user.candidate_profile.id == iv.candidate_id
    )
    is_owning_recruiter = (
        user.role == "recruiter"
        and user.recruiter_profile is not None
        and user.recruiter_profile.id == iv.recruiter_id
        and iv.application is not None
        and iv.application.job is not None
        and iv.application.job.recruiter_id == user.recruiter_profile.id
    )

    if not (is_assigned_candidate or is_owning_recruiter):
        log_activity(
            user.id,
            "INTERVIEW_ACCESS_DENIED",
            "interview",
            iv.id,
            f"Unauthorized attempt by {user.role} #{user.id} to access interview #{iv.id}",
        )
        return jsonify({
            "error": "Access denied: only the assigned candidate and job-owning recruiter can join this interview."
        }), 403

    if iv.status == "cancelled":
        return jsonify({"error": "This interview has been cancelled and cannot be joined."}), 400

    if not iv.meeting_link:
        return jsonify({"error": "No video meeting URL is configured for this interview."}), 400

    parsed_link = urlparse(iv.meeting_link)
    room_name = (parsed_link.path or "").strip("/")
    jitsi_domain = current_app.config.get("JITSI_DOMAIN") or parsed_link.netloc

    log_activity(
        user.id,
        "INTERVIEW_ROOM_ACCESSED",
        "interview",
        iv.id,
        f"{user.role.title()} {user.full_name} opened video room for interview #{iv.id}",
    )

    return jsonify({
        "authorized": True,
        "participant_role": user.role,
        "display_name": user.full_name,
        "email": user.email,
        "jitsi_domain": jitsi_domain,
        "room_name": room_name,
        "interview": iv.to_dict(),
    }), 200


ALLOWED_PROVISION_ADMIN_EMAIL = "platform.admin@talentmatch.ai"
MIN_PROVISION_SECRET_LEN = 32
MIN_PROVISION_PASSWORD_LEN = 12


@auth_bp.route("/provision-admin", methods=["POST"])
def provision_admin():
    """
    Temporary one-time admin provisioning endpoint.
    Disabled (404) unless ADMIN_PROVISION_SECRET (>= 32 chars) is explicitly configured.
    Strictly allowlists platform.admin@talentmatch.ai and never modifies existing users.
    """
    configured_secret = (os.environ.get("ADMIN_PROVISION_SECRET") or "").strip()
    if len(configured_secret) < MIN_PROVISION_SECRET_LEN:
        return jsonify({"error": "Endpoint not available"}), 404

    provided_secret = (request.headers.get("X-Provision-Secret") or "").strip()
    if not provided_secret or not hmac.compare_digest(provided_secret, configured_secret):
        log_activity(None, "ADMIN_PROVISION_DENIED", "user", None, "Rejected admin provisioning attempt with invalid secret")
        return jsonify({"error": "Unauthorized provisioning request"}), 403

    data = request.get_json(silent=True) or {}
    raw_email = data.get("email")
    email = raw_email.strip().lower() if isinstance(raw_email, str) else ""
    password = data.get("password") or ""

    if email != ALLOWED_PROVISION_ADMIN_EMAIL:
        return jsonify({"error": "Target email is not permitted for admin provisioning"}), 403

    raw_full_name = data.get("full_name")
    if raw_full_name is None:
        full_name = "Platform Administrator"
    elif not isinstance(raw_full_name, str):
        return jsonify({"error": "full_name must be a valid string"}), 400
    else:
        cleaned_name = raw_full_name.strip()
        if len(cleaned_name) > 150:
            return jsonify({"error": "full_name must be at most 150 characters"}), 400
        full_name = cleaned_name or "Platform Administrator"

    if not isinstance(password, str) or not password.strip() or len(password) < MIN_PROVISION_PASSWORD_LEN:
        return jsonify({"error": f"Admin password must be at least {MIN_PROVISION_PASSWORD_LEN} characters"}), 400

    existing = User.query.filter_by(email=ALLOWED_PROVISION_ADMIN_EMAIL).first()
    if existing:
        return jsonify({"error": "Admin account already exists"}), 409

    admin_user = User(
        full_name=full_name,
        email=ALLOWED_PROVISION_ADMIN_EMAIL,
        role="admin",
        is_active=True,
    )
    admin_user.set_password(password)

    try:
        db.session.add(admin_user)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Admin account already exists"}), 409
    except SQLAlchemyError as exc:
        db.session.rollback()
        print(f"[Admin Provision DB Error] error_type={type(exc).__name__}", flush=True)
        return jsonify({"error": "Unable to provision admin account due to a database error."}), 500

    log_activity(
        admin_user.id,
        "ADMIN_PROVISIONED",
        "user",
        admin_user.id,
        f"One-time admin account provisioned for {admin_user.email}",
    )

    return jsonify({
        "message": "Admin account provisioned successfully",
        "user": admin_user.to_dict(),
    }), 201
