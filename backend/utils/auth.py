from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from models import db, User, ActivityLog, Notification
from utils.email_service import send_real_email


def role_required(*allowed_roles):
    """
    Role-Based Access Control (RBAC) decorator protecting private endpoints.
    Verifies valid JWT, active user account, and authorized role.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user_id = int(get_jwt_identity())
            user = User.query.get(user_id)
            if not user:
                return jsonify({"error": "Authenticated user no longer exists"}), 401
            if not user.is_active:
                return jsonify({"error": "Your account has been deactivated by an administrator"}), 403
            if allowed_roles and user.role not in allowed_roles:
                return jsonify({
                    "error": "Forbidden: insufficient role permissions",
                    "required_roles": list(allowed_roles),
                    "your_role": user.role,
                }), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def get_current_user() -> User:
    user_id = int(get_jwt_identity())
    return User.query.get(user_id)


def log_activity(user_id, action: str, entity_type: str = None, entity_id: int = None, details: str = None):
    try:
        ip = request.remote_addr if request else None
        entry = ActivityLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
            ip_address=ip,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception:
        db.session.rollback()


def create_notification(user_id: int, title: str, message: str, notif_type: str = "info", link: str = None, send_email: bool = False):
    email_result = {"sent": False, "reason": "In-app notification only"}
    try:
        n = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=notif_type,
            link=link,
        )
        db.session.add(n)
        db.session.commit()
        if send_email:
            recipient = User.query.get(user_id)
            if recipient and recipient.email:
                email_result = send_real_email(recipient.email, f"TalentMatch AI: {title}", message)
    except Exception:
        db.session.rollback()
    return email_result
