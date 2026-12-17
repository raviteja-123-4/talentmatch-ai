"""
Optional Real SMTP Email Notification Service.
Only attempts SMTP delivery when MAIL_ENABLED=true and valid SMTP configuration is present.
Never fakes email delivery success.
"""

import smtplib
from email.message import EmailMessage
from flask import current_app


def send_real_email(to_email: str, subject: str, body: str) -> dict:
    """
    Send an email via configured SMTP server if enabled.
    Returns {"sent": bool, "reason": str}.
    """
    try:
        cfg = current_app.config
    except RuntimeError:
        return {"sent": False, "reason": "No Flask application context"}

    if not cfg.get("MAIL_ENABLED"):
        return {"sent": False, "reason": "SMTP email disabled (MAIL_ENABLED=false)"}

    host = (cfg.get("SMTP_HOST") or "").strip()
    user = (cfg.get("SMTP_USER") or "").strip()
    password = cfg.get("SMTP_PASSWORD") or ""
    sender = (cfg.get("SMTP_FROM") or user).strip()
    port = int(cfg.get("SMTP_PORT") or 587)
    use_tls = bool(cfg.get("SMTP_USE_TLS", True))

    if not host or not sender or not to_email:
        return {"sent": False, "reason": "Incomplete SMTP configuration"}

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(host, port, timeout=10) as server:
            if use_tls:
                server.starttls()
            if user and password:
                server.login(user, password)
            server.send_message(msg)
        return {"sent": True, "reason": "Delivered via SMTP"}
    except Exception as exc:
        return {"sent": False, "reason": f"SMTP delivery failed: {str(exc)}"}
