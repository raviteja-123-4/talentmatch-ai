import os
import sys

# Ensure backend root is on Python path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy import text

from config import Config, parse_cors_origins, validate_production_settings
from models import db
from routes.auth_routes import auth_bp
from routes.candidate_routes import candidate_bp
from routes.recruiter_routes import recruiter_bp
from routes.admin_routes import admin_bp
from seed import seed_database


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)

    validate_production_settings(
        app_env=app.config.get("APP_ENV", "development"),
        secret_key=app.config.get("SECRET_KEY"),
        jwt_secret_key=app.config.get("JWT_SECRET_KEY"),
    )

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    cors_origins = app.config.get("CORS_ORIGINS")
    if cors_origins is None:
        cors_origins = parse_cors_origins(app_env=app.config.get("APP_ENV", "development"))
    # Never combine wildcard '*' origins with supports_credentials=True
    CORS(app, resources={r"/api/*": {"origins": cors_origins}}, supports_credentials=True)

    db.init_app(app)
    jwt = JWTManager(app)

    @jwt.unauthorized_loader
    def unauthorized_callback(reason):
        return jsonify({"error": "Authentication required", "details": reason}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(reason):
        return jsonify({"error": "Invalid authentication token", "details": reason}), 401

    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({"error": "Session expired. Please log in again."}), 401

    # Register API blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(candidate_bp)
    app.register_blueprint(recruiter_bp)
    app.register_blueprint(admin_bp)

    @app.route("/api/health", methods=["GET"])
    def health():
        try:
            db.session.execute(text("SELECT 1"))
            db_ok = True
        except Exception:
            db_ok = False
        return jsonify({
            "status": "healthy" if db_ok else "degraded",
            "database": "MySQL connected" if db_ok else "disconnected",
            "ai_engine": "TF-IDF + Cosine Similarity + PyMuPDF active",
        }), 200 if db_ok else 500

    # Local development auto-init only; production Gunicorn workers do not auto-seed or mutate schema on boot
    if app.config.get("AUTO_CREATE_TABLES", False):
        with app.app_context():
            db.create_all()
            if app.config.get("RUN_SEED_ON_BOOT", False):
                seed_database(app.config["UPLOAD_FOLDER"])

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    is_dev = app.config.get("APP_ENV", "development") == "development"
    debug_enabled = is_dev and os.environ.get("FLASK_DEBUG", "true").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_enabled, use_reloader=False)
