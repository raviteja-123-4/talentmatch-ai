import os
from datetime import timedelta
from typing import Dict, List, Optional
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

_INSECURE_SECRET_VALUES = {
    "",
    "talentmatch-ai-secret-key-2026-dev",
    "talentmatch-jwt-secret-key-2026-dev",
    "replace-with-random-flask-secret-key",
    "replace-with-random-jwt-secret-key",
    "changeme",
    "secret",
}


def build_database_uri(
    database_url: Optional[str] = None,
    mysql_user: Optional[str] = None,
    mysql_password: Optional[str] = None,
    mysql_host: Optional[str] = None,
    mysql_port: Optional[str] = None,
    mysql_db: Optional[str] = None,
) -> str:
    """Resolve SQLAlchemy database URI from DATABASE_URL or discrete MySQL env vars."""
    raw_url = (database_url if database_url is not None else os.environ.get("DATABASE_URL", "")).strip()
    if raw_url:
        if raw_url.startswith("mysql://"):
            raw_url = "mysql+pymysql://" + raw_url[len("mysql://"):]
        return raw_url

    user = mysql_user if mysql_user is not None else os.environ.get("MYSQL_USER", "root")
    password = mysql_password if mysql_password is not None else os.environ.get("MYSQL_PASSWORD", "")
    host = mysql_host if mysql_host is not None else os.environ.get("MYSQL_HOST", "127.0.0.1")
    port = mysql_port if mysql_port is not None else os.environ.get("MYSQL_PORT", "3306")
    db_name = mysql_db if mysql_db is not None else os.environ.get("MYSQL_DB", "ai_recruitment_db")
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{db_name}?charset=utf8mb4"


def build_engine_options(ssl_ca: Optional[str] = None) -> Dict[str, object]:
    """Build production-safe SQLAlchemy connection pool and optional MySQL SSL options."""
    options: Dict[str, object] = {
        "pool_pre_ping": True,
        "pool_recycle": int(os.environ.get("DB_POOL_RECYCLE", "280")),
        "pool_size": int(os.environ.get("DB_POOL_SIZE", "5")),
        "max_overflow": int(os.environ.get("DB_MAX_OVERFLOW", "10")),
        "pool_timeout": int(os.environ.get("DB_POOL_TIMEOUT", "30")),
    }
    ca_path = (ssl_ca if ssl_ca is not None else os.environ.get("MYSQL_SSL_CA", "")).strip()
    if ca_path:
        options["connect_args"] = {"ssl": {"ca": ca_path}}
    return options


def parse_cors_origins(raw_origins: Optional[str] = None, app_env: str = "development") -> List[str]:
    """
    Parse comma-separated CORS_ORIGINS safely.
    Never returns '*' so supports_credentials=True stays compliant and secure.
    """
    raw = raw_origins if raw_origins is not None else os.environ.get("CORS_ORIGINS", "")
    origins = [
        o.strip().rstrip("/")
        for o in raw.split(",")
        if o.strip() and o.strip() != "*"
    ]
    if origins:
        return origins
    if app_env == "production":
        return []
    return ["http://localhost:5173", "http://127.0.0.1:5173"]


def normalize_jitsi_domain(raw_domain: Optional[str] = None) -> str:
    """Normalize JITSI_DOMAIN env var to bare hostname (defaults to meet.jit.si in local dev)."""
    domain = (raw_domain if raw_domain is not None else os.environ.get("JITSI_DOMAIN", "meet.jit.si")).strip()
    domain = domain.replace("https://", "").replace("http://", "").strip("/")
    return domain or "meet.jit.si"


def validate_production_settings(
    app_env: str,
    secret_key: Optional[str],
    jwt_secret_key: Optional[str],
    raw_cors_origins: Optional[str] = None,
) -> None:
    """Fail fast in production if secrets are missing/weak or wildcard CORS is configured."""
    if app_env != "production":
        return

    for env_name, value in (("SECRET_KEY", secret_key), ("JWT_SECRET_KEY", jwt_secret_key)):
        cleaned = (value or "").strip()
        if not cleaned or cleaned in _INSECURE_SECRET_VALUES or len(cleaned) < 32:
            raise RuntimeError(
                f"Production configuration error: {env_name} must be explicitly set to a strong random secret (min 32 chars)."
            )

    raw_cors = (raw_cors_origins if raw_cors_origins is not None else os.environ.get("CORS_ORIGINS", "")).strip()
    if "*" in [item.strip() for item in raw_cors.split(",") if item.strip()]:
        raise RuntimeError(
            "Production configuration error: CORS_ORIGINS must not contain wildcard '*' when credentials are enabled."
        )


class Config:
    APP_ENV = os.environ.get("FLASK_ENV", os.environ.get("APP_ENV", "development")).lower()
    ENABLE_DEMO_LOGIN = (
        os.environ.get("ENABLE_DEMO_LOGIN", "true" if APP_ENV == "development" else "false").lower() == "true"
    )

    if APP_ENV == "production":
        SECRET_KEY = os.environ.get("SECRET_KEY", "")
        JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "")
    else:
        SECRET_KEY = os.environ.get("SECRET_KEY", "talentmatch-ai-secret-key-2026-dev")
        JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "talentmatch-jwt-secret-key-2026-dev")

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.environ.get("JWT_ACCESS_TOKEN_HOURS", "12")))
    JWT_TOKEN_LOCATION = ["headers"]

    MYSQL_HOST = os.environ.get("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT = os.environ.get("MYSQL_PORT", "3306")
    MYSQL_USER = os.environ.get("MYSQL_USER", "root")
    MYSQL_PASSWORD = os.environ.get("MYSQL_PASSWORD", "")
    MYSQL_DB = os.environ.get("MYSQL_DB", "ai_recruitment_db")
    MYSQL_SSL_CA = os.environ.get("MYSQL_SSL_CA", "").strip()

    SQLALCHEMY_DATABASE_URI = build_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = build_engine_options(MYSQL_SSL_CA)

    CORS_ORIGINS = parse_cors_origins(app_env=APP_ENV)

    AUTO_CREATE_TABLES = (
        os.environ.get("AUTO_CREATE_TABLES", "true" if APP_ENV == "development" else "false").lower() == "true"
    )
    RUN_SEED_ON_BOOT = (
        os.environ.get("RUN_SEED_ON_BOOT", "true" if APP_ENV == "development" else "false").lower() == "true"
    )

    UPLOAD_FOLDER = os.path.abspath(
        os.environ.get("UPLOAD_FOLDER") or os.path.join(BASE_DIR, "uploads", "resumes")
    )
    MAX_CONTENT_LENGTH = int(os.environ.get("MAX_CONTENT_LENGTH_MB", "10")) * 1024 * 1024
    JITSI_DOMAIN = normalize_jitsi_domain()

    # Optional SMTP Real Email Notifications (disabled unless explicitly configured)
    MAIL_ENABLED = os.environ.get("MAIL_ENABLED", "false").lower() == "true"
    SMTP_HOST = os.environ.get("SMTP_HOST", "")
    SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
    SMTP_USER = os.environ.get("SMTP_USER", "")
    SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
    SMTP_FROM = os.environ.get("SMTP_FROM", "")
    SMTP_USE_TLS = os.environ.get("SMTP_USE_TLS", "true").lower() == "true"

    # Configurable Default AI Matching Weights (auto-normalized to 1.0 in ai_engine)
    AI_DEFAULT_WEIGHTS = {
        "skills": float(os.environ.get("AI_WEIGHT_SKILLS", 0.50)),
        "experience": float(os.environ.get("AI_WEIGHT_EXPERIENCE", 0.20)),
        "education": float(os.environ.get("AI_WEIGHT_EDUCATION", 0.10)),
        "text_similarity": float(os.environ.get("AI_WEIGHT_TEXT", 0.20)),
    }


validate_production_settings(
    app_env=Config.APP_ENV,
    secret_key=Config.SECRET_KEY,
    jwt_secret_key=Config.JWT_SECRET_KEY,
)
