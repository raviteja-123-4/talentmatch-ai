import os
from flask import current_app


def resolve_resume_file_path(resume_row):
    """
    Resolve a stored resume PDF path across local disks and configurable UPLOAD_FOLDER mounts
    (e.g., Render Persistent Disk at /var/data/uploads/resumes).
    """
    if not resume_row:
        return None

    recorded = (resume_row.file_path or "").strip()
    if recorded and os.path.isfile(recorded):
        return recorded

    upload_dir = current_app.config.get("UPLOAD_FOLDER")
    if upload_dir and recorded:
        fallback_path = os.path.join(upload_dir, os.path.basename(recorded))
        if os.path.isfile(fallback_path):
            return fallback_path

    return None
