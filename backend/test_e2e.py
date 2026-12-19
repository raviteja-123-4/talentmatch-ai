"""
Comprehensive End-to-End Integration Test Suite for TalentMatch AI.
Verifies:
- MySQL Connectivity & Seeded 13 Tables
- User Registration & JWT Authentication + Role-Based Authorization (401 / 403)
- Candidate Profile Update & Automatic Skill Sync
- PyMuPDF PDF Resume Upload, Extraction, Verification & PDF Preview
- Candidate Job Application, Duplicate Prevention & Application Tracking
- Recruiter Job Creation/Editing, Custom-Weight Ranking, Shortlist, Reject, Interview Scheduling/Updates & Mark-All-Read Notifications
- Admin User Status Toggle, Platform Analytics & Activity Logs
"""

import atexit
import io
import os
import shutil
import sys
import uuid
import tempfile
import subprocess
import unittest
import pymysql
from sqlalchemy import event, text
from sqlalchemy.engine import make_url

# Enforce an isolated disposable local MySQL test database & temp upload dir BEFORE importing app/config.
# Guarantees E2E tests can NEVER connect to production TiDB or modify production/dev accounts.
_TEST_UID = uuid.uuid4().hex[:8]
_TEST_DB_NAME = f"ai_recruitment_test_{_TEST_UID}"
_TEST_UPLOAD_DIR = tempfile.mkdtemp(prefix=f"tm_e2e_uploads_{_TEST_UID}_")
_LOCAL_TEST_HOST = "127.0.0.1"
_LOCAL_TEST_PORT = int(os.environ.get("E2E_MYSQL_PORT", "3306"))
_LOCAL_TEST_USER = os.environ.get("E2E_MYSQL_USER", "root")
_LOCAL_TEST_PASSWORD = os.environ.get("E2E_MYSQL_PASSWORD", "")

os.environ["FLASK_ENV"] = "development"
os.environ["APP_ENV"] = "development"
os.environ["DATABASE_URL"] = ""
os.environ["MYSQL_HOST"] = _LOCAL_TEST_HOST
os.environ["MYSQL_PORT"] = str(_LOCAL_TEST_PORT)
os.environ["MYSQL_USER"] = _LOCAL_TEST_USER
os.environ["MYSQL_PASSWORD"] = _LOCAL_TEST_PASSWORD
os.environ["MYSQL_DB"] = _TEST_DB_NAME
os.environ["MYSQL_SSL_CA"] = ""
os.environ["UPLOAD_FOLDER"] = _TEST_UPLOAD_DIR
os.environ["AUTO_CREATE_TABLES"] = "true"
os.environ["RUN_SEED_ON_BOOT"] = "true"
os.environ["ENABLE_DEMO_LOGIN"] = "true"


def _create_disposable_test_db():
    conn = pymysql.connect(
        host=_LOCAL_TEST_HOST,
        port=_LOCAL_TEST_PORT,
        user=_LOCAL_TEST_USER,
        password=_LOCAL_TEST_PASSWORD,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE `{_TEST_DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
    finally:
        conn.close()


_create_disposable_test_db()

from app import app  # noqa: E402
os.environ.pop("AUTO_CREATE_TABLES", None)
os.environ.pop("RUN_SEED_ON_BOOT", None)
os.environ.pop("ENABLE_DEMO_LOGIN", None)
from config import (  # noqa: E402
    build_database_uri,
    build_engine_options,
    normalize_jitsi_domain,
    parse_cors_origins,
    validate_production_settings,
)
from utils.storage import resolve_resume_file_path  # noqa: E402
from models import db, User, Job, Resume, ActivityLog  # noqa: E402
from ai_engine import create_pdf_from_text  # noqa: E402
from ai_engine.resume_parser import extract_education, extract_experience_years  # noqa: E402
from utils.email_service import send_real_email  # noqa: E402

_resolved_test_url = make_url(app.config.get("SQLALCHEMY_DATABASE_URI", ""))
if (
    _resolved_test_url.host not in ("127.0.0.1", "localhost")
    or "tidb" in (_resolved_test_url.host or "").lower()
    or _resolved_test_url.database != _TEST_DB_NAME
):
    raise RuntimeError(
        f"Unsafe E2E database target ({_resolved_test_url.host}/{_resolved_test_url.database}); "
        f"refusing to run outside disposable database {_TEST_DB_NAME}."
    )

_CLEANED_UP_TEST_DB = False


def _cleanup_disposable_test_env():
    global _CLEANED_UP_TEST_DB
    if _CLEANED_UP_TEST_DB:
        return
    _CLEANED_UP_TEST_DB = True
    try:
        with app.app_context():
            db.session.remove()
            db.engine.dispose()
    except Exception:
        pass
    if _TEST_DB_NAME.startswith("ai_recruitment_test_"):
        try:
            conn = pymysql.connect(
                host=_LOCAL_TEST_HOST,
                port=_LOCAL_TEST_PORT,
                user=_LOCAL_TEST_USER,
                password=_LOCAL_TEST_PASSWORD,
                charset="utf8mb4",
                autocommit=True,
            )
            try:
                with conn.cursor() as cur:
                    cur.execute(f"DROP DATABASE IF EXISTS `{_TEST_DB_NAME}`")
            finally:
                conn.close()
        except Exception:
            pass
    shutil.rmtree(_TEST_UPLOAD_DIR, ignore_errors=True)


atexit.register(_cleanup_disposable_test_env)


def tearDownModule():
    _cleanup_disposable_test_env()


class TestTalentMatchE2E(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = app.test_client()
        cls.uid_suffix = uuid.uuid4().hex[:8]
        cls.test_cand_email = f"e2e_cand_{cls.uid_suffix}@talentmatch.ai"
        cls.test_rec_email = f"e2e_rec_{cls.uid_suffix}@talentmatch.ai"
        cls.created_user_ids = []
        cls.created_job_ids = []
        cls.created_resume_files = []

        # Seeded accounts
        cls.cand_token = cls._login("candidate@talentmatch.ai", "Candidate@123")
        cls.rec_token = cls._login("recruiter@talentmatch.ai", "Recruiter@123")
        cls.admin_token = cls._login("admin@talentmatch.ai", "Admin@123")

        # Will be populated during registration & workflow tests
        cls.new_cand_token = None
        cls.new_cand_user_id = None
        cls.new_rec_token = None
        cls.new_rec_user_id = None
        cls.test_job_id = None
        cls.test_app_id = None
        cls.test_interview_id = None

    @classmethod
    def tearDownClass(cls):
        with app.app_context():
            for job_id in cls.created_job_ids:
                job = db.session.get(Job, job_id)
                if job:
                    db.session.delete(job)
            for uid in cls.created_user_ids:
                user = db.session.get(User, uid)
                if user:
                    db.session.delete(user)
            db.session.commit()

        for fpath in cls.created_resume_files:
            if fpath and os.path.exists(fpath):
                try:
                    os.remove(fpath)
                except OSError:
                    pass

    @classmethod
    def _login(cls, email, password):
        resp = cls.client.post("/api/auth/login", json={"email": email, "password": password})
        assert resp.status_code == 200, f"Login failed for {email}: {resp.get_json()}"
        return resp.get_json()["access_token"]

    def _headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def test_01_health_check(self):
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["database"], "MySQL connected")

    def test_02_rbac_security(self):
        self.assertEqual(self.client.get("/api/candidate/dashboard").status_code, 401)
        self.assertEqual(self.client.get("/api/recruiter/dashboard", headers=self._headers(self.cand_token)).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/dashboard", headers=self._headers(self.cand_token)).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/users", headers=self._headers(self.rec_token)).status_code, 403)

    def test_03_user_registration_and_login(self):
        # Register new candidate
        c_resp = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "E2E Test Candidate",
                "email": self.test_cand_email,
                "password": "TestPassword@123",
                "role": "candidate",
                "desired_role": "Backend ML Engineer",
            },
        )
        self.assertEqual(c_resp.status_code, 201)
        c_data = c_resp.get_json()
        self.__class__.new_cand_token = c_data["access_token"]
        self.__class__.new_cand_user_id = c_data["user"]["id"]
        self.created_user_ids.append(c_data["user"]["id"])

        # Register new recruiter
        r_resp = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "E2E Test Recruiter",
                "email": self.test_rec_email,
                "password": "TestPassword@123",
                "role": "recruiter",
                "company_name": "E2E Verification Labs",
            },
        )
        self.assertEqual(r_resp.status_code, 201)
        r_data = r_resp.get_json()
        self.__class__.new_rec_token = r_data["access_token"]
        self.__class__.new_rec_user_id = r_data["user"]["id"]
        self.created_user_ids.append(r_data["user"]["id"])

        # Duplicate email rejected
        dup_resp = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Duplicate",
                "email": self.test_cand_email,
                "password": "TestPassword@123",
                "role": "candidate",
            },
        )
        self.assertEqual(dup_resp.status_code, 409)

        # Login with newly registered candidate
        logged_token = self._login(self.test_cand_email, "TestPassword@123")
        self.assertTrue(bool(logged_token))

        # Login with explicit matching role succeeds for all 3 roles
        for role_name, em, pw in [
            ("candidate", "candidate@talentmatch.ai", "Candidate@123"),
            ("recruiter", "recruiter@talentmatch.ai", "Recruiter@123"),
            ("admin", "admin@talentmatch.ai", "Admin@123"),
        ]:
            ok_r = self.client.post("/api/auth/login", json={"email": em, "password": pw, "role": role_name})
            self.assertEqual(ok_r.status_code, 200)
            self.assertEqual(ok_r.get_json()["user"]["role"], role_name)

        # Role mismatch rejected with 403
        mismatch_r = self.client.post(
            "/api/auth/login",
            json={"email": "candidate@talentmatch.ai", "password": "Candidate@123", "role": "admin"},
        )
        self.assertEqual(mismatch_r.status_code, 403)
        self.assertIn("Role mismatch", mismatch_r.get_json()["error"])

        # Invalid password rejected with 401
        bad_pw = self.client.post(
            "/api/auth/login",
            json={"email": "candidate@talentmatch.ai", "password": "WrongPassword", "role": "candidate"},
        )
        self.assertEqual(bad_pw.status_code, 401)
        self.assertIn("Invalid email or password", bad_pw.get_json()["error"])

        # Development Demo Login works for all 3 roles and accesses their protected portals
        for role_name, dash_path in [
            ("candidate", "/api/candidate/dashboard"),
            ("recruiter", "/api/recruiter/dashboard"),
            ("admin", "/api/admin/dashboard"),
        ]:
            d_resp = self.client.post("/api/auth/demo-login", json={"role": role_name})
            self.assertEqual(d_resp.status_code, 200)
            d_data = d_resp.get_json()
            self.assertEqual(d_data["user"]["role"], role_name)
            portal_resp = self.client.get(dash_path, headers=self._headers(d_data["access_token"]))
            self.assertEqual(portal_resp.status_code, 200)

        # Demo login blocked when ENABLE_DEMO_LOGIN is False (production safeguard)
        prev_flag = app.config.get("ENABLE_DEMO_LOGIN")
        try:
            app.config["ENABLE_DEMO_LOGIN"] = False
            prod_demo = self.client.post("/api/auth/demo-login", json={"role": "admin"})
            self.assertEqual(prod_demo.status_code, 403)
        finally:
            app.config["ENABLE_DEMO_LOGIN"] = prev_flag

        # Forgot password endpoint
        fp_resp = self.client.post("/api/auth/forgot-password", json={"email": "candidate@talentmatch.ai"})
        self.assertEqual(fp_resp.status_code, 200)

        # Admin self-registration must remain strictly disallowed
        admin_reg = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Unauthorized Admin",
                "email": f"admin_attempt_{uuid.uuid4().hex[:6]}@example.com",
                "password": "TestPassword@123",
                "role": "admin",
            },
        )
        self.assertEqual(admin_reg.status_code, 400)

        # Existing seeded resumes and applications remain accessible
        cand_hdrs = self._headers(self.cand_token)
        self.assertGreaterEqual(len(self.client.get("/api/candidate/resume", headers=cand_hdrs).get_json()), 1)
        self.assertGreaterEqual(len(self.client.get("/api/candidate/applications", headers=cand_hdrs).get_json()), 1)

    def test_04_candidate_profile_update_and_resume_flow(self):
        token = self.__class__.new_cand_token
        self.assertIsNotNone(token)

        # Update candidate profile
        prof_resp = self.client.put(
            "/api/candidate/profile",
            json={
                "full_name": "E2E Updated Candidate",
                "phone": "+91-9876500001",
                "location": "Bengaluru, India",
                "headline": "Python & Flask AI Engineer",
                "desired_role": "AI Backend Engineer",
                "years_experience": 3.5,
                "education_level": "Master",
                "education_details": "M.Tech in CSE",
                "summary": "Building Flask REST APIs, MySQL schemas, and Scikit-learn TF-IDF ranking pipelines.",
                "skills": ["Python", "Flask", "MySQL", "Scikit-learn", "Docker"],
            },
            headers=self._headers(token),
        )
        self.assertEqual(prof_resp.status_code, 200)
        prof = prof_resp.get_json()["profile"]
        self.assertEqual(prof["headline"], "Python & Flask AI Engineer")
        self.assertEqual(prof["years_experience"], 3.5)
        skill_names = [s["skill_name"] for s in prof["skills"]]
        self.assertIn("Python", skill_names)
        self.assertIn("Scikit-learn", skill_names)

        # Upload PDF resume -> PyMuPDF extract -> verify -> preview
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            pdf_path = tmp.name

        try:
            create_pdf_from_text(
                pdf_path,
                "E2E Test Candidate Resume",
                [
                    f"Email: {self.test_cand_email} | Phone: +91-9876500001",
                    "3.5 years of experience building AI systems.",
                    "Skills: Python, Flask, React, MySQL, Scikit-learn, NLP, Docker",
                    "Education: M.Tech in Computer Science",
                ],
            )
            with open(pdf_path, "rb") as f:
                up_resp = self.client.post(
                    "/api/candidate/resume/upload",
                    data={"file": (f, "e2e_resume.pdf")},
                    content_type="multipart/form-data",
                    headers=self._headers(token),
                )
            self.assertEqual(up_resp.status_code, 201)
            resume_data = up_resp.get_json()["resume"]
            self.assertIn("Python", resume_data["extracted_skills"])
            self.assertIn("NLP", resume_data["extracted_skills"])

            # Track uploaded server file path for cleanup
            with app.app_context():
                res_obj = db.session.get(Resume, resume_data["id"])
                if res_obj:
                    self.created_resume_files.append(res_obj.file_path)

            # Verify endpoint
            v_resp = self.client.put(
                f"/api/candidate/resume/{resume_data['id']}/verify",
                json={
                    "extracted_email": self.test_cand_email,
                    "extracted_phone": "+91-9876500001",
                    "extracted_education": "Master",
                    "extracted_experience_years": 3.5,
                    "extracted_skills": resume_data["extracted_skills"],
                },
                headers=self._headers(token),
            )
            self.assertEqual(v_resp.status_code, 200)
            self.assertTrue(v_resp.get_json()["resume"]["is_verified"])

            # Preview binary PDF
            p_resp = self.client.get(
                f"/api/candidate/resume/{resume_data['id']}/preview",
                headers=self._headers(token),
            )
            self.assertEqual(p_resp.status_code, 200)
            self.assertEqual(p_resp.mimetype, "application/pdf")
        finally:
            if os.path.exists(pdf_path):
                os.remove(pdf_path)

    def test_05_recommendations_exclude_expired_and_explain_scores(self):
        resp = self.client.get("/api/candidate/recommendations", headers=self._headers(self.new_cand_token))
        self.assertEqual(resp.status_code, 200)
        recs = resp.get_json()
        self.assertGreater(len(recs), 0)
        titles = [r["job"]["title"] for r in recs]
        self.assertNotIn("Legacy Systems PHP Intern (Expired Sample)", titles)

        first_match = recs[0]["match"]
        self.assertGreaterEqual(first_match["overall_score"], 0)
        self.assertLessEqual(first_match["overall_score"], 100)
        self.assertIn("explanation", first_match)
        self.assertIn("matching_skills", first_match)
        self.assertIn("missing_skills", first_match)

    def test_06_recruiter_create_edit_job_and_candidate_apply(self):
        # Recruiter creates a job
        create_resp = self.client.post(
            "/api/recruiter/jobs",
            json={
                "title": "E2E Python & NLP Engineer",
                "department": "AI",
                "location": "Remote",
                "job_type": "Full-time",
                "min_experience_years": 2.0,
                "max_experience_years": 6.0,
                "required_education": "Bachelor",
                "salary_range": "15 - 20 LPA",
                "description": "Build Flask and Scikit-learn NLP matching engines backed by MySQL.",
                "qualifications": "Bachelor degree with Python, Flask, NLP, MySQL experience.",
                "required_skills": [
                    {"skill_name": "Python", "is_mandatory": True},
                    {"skill_name": "Flask", "is_mandatory": True},
                    {"skill_name": "NLP", "is_mandatory": False},
                ],
            },
            headers=self._headers(self.new_rec_token),
        )
        self.assertEqual(create_resp.status_code, 201)
        job_id = create_resp.get_json()["job"]["id"]
        self.__class__.test_job_id = job_id
        self.created_job_ids.append(job_id)

        # Recruiter edits the job (PUT /api/recruiter/jobs/<id>)
        edit_resp = self.client.put(
            f"/api/recruiter/jobs/{job_id}",
            json={
                "title": "E2E Senior Python & NLP Engineer",
                "description": "Updated description: architect Flask REST APIs, PyMuPDF parsers, and MySQL schemas.",
                "expires_at": "2027-03-31T23:59:59",
                "required_skills": [
                    {"skill_name": "Python", "is_mandatory": True},
                    {"skill_name": "Flask", "is_mandatory": True},
                    {"skill_name": "MySQL", "is_mandatory": True},
                ],
            },
            headers=self._headers(self.new_rec_token),
        )
        self.assertEqual(edit_resp.status_code, 200)
        edited_job = edit_resp.get_json()["job"]
        self.assertEqual(edited_job["title"], "E2E Senior Python & NLP Engineer")
        self.assertIn("MySQL", [s["skill_name"] for s in edited_job["required_skills"]])

        # Candidate applies to the job
        apply_resp = self.client.post(
            f"/api/candidate/jobs/{job_id}/apply",
            json={"cover_note": "Strong fit with verified Python, Flask, and MySQL skills."},
            headers=self._headers(self.new_cand_token),
        )
        self.assertEqual(apply_resp.status_code, 201)
        app_obj = apply_resp.get_json()["application"]
        self.__class__.test_app_id = app_obj["id"]

        # Duplicate application blocked (409)
        dup_apply = self.client.post(
            f"/api/candidate/jobs/{job_id}/apply",
            json={"cover_note": "Applying again"},
            headers=self._headers(self.new_cand_token),
        )
        self.assertEqual(dup_apply.status_code, 409)

        # Candidate views applications & tracking endpoint
        list_resp = self.client.get("/api/candidate/applications", headers=self._headers(self.new_cand_token))
        self.assertEqual(list_resp.status_code, 200)
        self.assertTrue(any(a["id"] == self.__class__.test_app_id for a in list_resp.get_json()))

        track_resp = self.client.get(
            f"/api/candidate/applications/{self.__class__.test_app_id}",
            headers=self._headers(self.new_cand_token),
        )
        self.assertEqual(track_resp.status_code, 200)
        self.assertEqual(track_resp.get_json()["job_title"], "E2E Senior Python & NLP Engineer")

    def test_07_recruiter_shortlist_interview_reject_notifications_and_ranking(self):
        app_id = self.__class__.test_app_id
        job_id = self.__class__.test_job_id
        r_headers = self._headers(self.new_rec_token)

        # Verify ranking with custom weights
        rank_resp = self.client.get(
            f"/api/recruiter/jobs/{job_id}/ranked-candidates?applicants_only=true&w_skills=0.6&w_experience=0.2&w_education=0.1&w_text=0.1",
            headers=r_headers,
        )
        self.assertEqual(rank_resp.status_code, 200)
        ranked = rank_resp.get_json()["ranked_candidates"]
        self.assertEqual(len(ranked), 1)
        self.assertEqual(ranked[0]["rank"], 1)

        # Verify candidate profile endpoint returns the candidate's application ID for this recruiter
        cand_id = ranked[0]["candidate"]["id"]
        cand_prof_resp = self.client.get(f"/api/recruiter/candidates/{cand_id}", headers=r_headers)
        self.assertEqual(cand_prof_resp.status_code, 200)
        cand_apps = cand_prof_resp.get_json().get("applications", [])
        self.assertTrue(any(a["id"] == app_id for a in cand_apps))

        # Move to Under Review via PUT /status with notes
        ur_resp = self.client.put(
            f"/api/recruiter/applications/{app_id}/status",
            json={"status": "under_review", "recruiter_notes": "Reviewing candidate profile"},
            headers=r_headers,
        )
        self.assertEqual(ur_resp.status_code, 200)
        self.assertEqual(ur_resp.get_json()["application"]["status"], "under_review")

        # Shortlist WITHOUT request body (verifies fix for HTTP 415 bug)
        short_resp = self.client.post(f"/api/recruiter/applications/{app_id}/shortlist", headers=r_headers)
        self.assertEqual(short_resp.status_code, 200)
        self.assertEqual(short_resp.get_json()["application"]["status"], "shortlisted")

        # Verify recruiter dashboard count & candidate profile reflect shortlisted status
        dash_after_shortlist = self.client.get("/api/recruiter/dashboard", headers=r_headers).get_json()
        self.assertEqual(dash_after_shortlist["stats"]["shortlisted_count"], 1)
        cand_prof_after = self.client.get(f"/api/recruiter/candidates/{cand_id}", headers=r_headers).get_json()
        self.assertEqual(cand_prof_after["applications"][0]["status"], "shortlisted")

        # Schedule Video Call Interview -> generates unique Jitsi Meet room URL
        iv_resp = self.client.post(
            f"/api/recruiter/applications/{app_id}/interview",
            json={
                "scheduled_at": "2027-01-15T11:30:00",
                "interview_mode": "Video Call",
                "feedback": "Round 1 architecture interview",
            },
            headers=r_headers,
        )
        self.assertEqual(iv_resp.status_code, 201)
        iv_obj = iv_resp.get_json()["interview"]
        iv_id = iv_obj["id"]
        self.__class__.test_interview_id = iv_id
        self.assertTrue(iv_obj["meeting_link"].startswith("https://meet.jit.si/TalentMatchAI-Int-"))
        self.assertNotIn("meet.talentmatch.ai", iv_obj["meeting_link"])
        self.assertEqual(iv_obj["status"], "scheduled")

        # Schedule a second interview and confirm unique room ID per interview
        iv2_resp = self.client.post(
            f"/api/recruiter/applications/{app_id}/interview",
            json={
                "scheduled_at": "2027-01-16T11:30:00",
                "interview_mode": "Video Call",
                "feedback": "Round 2 follow-up",
            },
            headers=r_headers,
        )
        self.assertEqual(iv2_resp.status_code, 201)
        iv2_id = iv2_resp.get_json()["interview"]["id"]
        self.__class__.test_interview2_id = iv2_id
        self.assertNotEqual(iv2_resp.get_json()["interview"]["meeting_link"], iv_obj["meeting_link"])

        # Candidate & Recruiter dashboards both expose the scheduled interview + meeting_link
        c_dash = self.client.get("/api/candidate/dashboard", headers=self._headers(self.new_cand_token)).get_json()
        self.assertTrue(any(x["id"] == iv_id and x["meeting_link"] == iv_obj["meeting_link"] for x in c_dash["upcoming_interviews"]))
        r_dash = self.client.get("/api/recruiter/dashboard", headers=r_headers).get_json()
        self.assertTrue(any(x["id"] == iv_id and x["meeting_link"] == iv_obj["meeting_link"] for x in r_dash["upcoming_interviews"]))

        # Protected Jitsi Room Access: both assigned candidate and owning recruiter get the exact same room_name
        c_access = self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=self._headers(self.new_cand_token))
        self.assertEqual(c_access.status_code, 200)
        r_access = self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=r_headers)
        self.assertEqual(r_access.status_code, 200)
        self.assertEqual(c_access.get_json()["room_name"], r_access.get_json()["room_name"])
        self.assertEqual(c_access.get_json()["jitsi_domain"], "meet.jit.si")

        # Accessing room MUST NOT auto-mark interview completed
        self.assertEqual(r_access.get_json()["interview"]["status"], "scheduled")

        # Unauthorized users (other candidate, other recruiter, admin, unauthenticated) blocked
        self.assertEqual(self.client.get(f"/api/auth/interviews/{iv_id}/access").status_code, 401)
        self.assertEqual(self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=self._headers(self.cand_token)).status_code, 403)
        self.assertEqual(self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=self._headers(self.rec_token)).status_code, 403)
        self.assertEqual(self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=self._headers(self.admin_token)).status_code, 403)

        # Only recruiter manually marks interview completed
        iv_upd = self.client.put(
            f"/api/recruiter/interviews/{iv_id}",
            json={"status": "completed", "feedback": "Strong technical answers"},
            headers=r_headers,
        )
        self.assertEqual(iv_upd.status_code, 200)
        self.assertEqual(iv_upd.get_json()["interview"]["status"], "completed")

        # Reject WITHOUT request body (verifies fix for HTTP 415 bug)
        rej_resp = self.client.post(f"/api/recruiter/applications/{app_id}/reject", headers=r_headers)
        self.assertEqual(rej_resp.status_code, 200)
        self.assertEqual(rej_resp.get_json()["application"]["status"], "rejected")

        # Recruiter Mark All Read notifications
        notif_read_all = self.client.put("/api/recruiter/notifications/read-all", headers=r_headers)
        self.assertEqual(notif_read_all.status_code, 200)
        notifs_after = self.client.get("/api/recruiter/notifications", headers=r_headers).get_json()
        self.assertTrue(all(n["is_read"] for n in notifs_after))

        # Recruiter analytics
        analytics_resp = self.client.get("/api/recruiter/analytics", headers=r_headers)
        self.assertEqual(analytics_resp.status_code, 200)
        self.assertIn("status_distribution", analytics_resp.get_json())

    def test_08_admin_user_status_toggle_analytics_and_logs(self):
        a_headers = self._headers(self.admin_token)
        target_uid = self.__class__.new_cand_user_id

        # Deactivate newly created candidate
        t1 = self.client.put(f"/api/admin/users/{target_uid}/toggle-status", headers=a_headers)
        self.assertEqual(t1.status_code, 200)
        self.assertFalse(t1.get_json()["user"]["is_active"])

        # Deactivated user login blocked with 403
        blocked_login = self.client.post(
            "/api/auth/login",
            json={"email": self.test_cand_email, "password": "TestPassword@123"},
        )
        self.assertEqual(blocked_login.status_code, 403)

        # Reactivate user
        t2 = self.client.put(f"/api/admin/users/{target_uid}/toggle-status", headers=a_headers)
        self.assertEqual(t2.status_code, 200)
        self.assertTrue(t2.get_json()["user"]["is_active"])

        # Login succeeds again
        ok_login = self.client.post(
            "/api/auth/login",
            json={"email": self.test_cand_email, "password": "TestPassword@123"},
        )
        self.assertEqual(ok_login.status_code, 200)

        # Admin dashboard, analytics, and activity logs
        dash_resp = self.client.get("/api/admin/dashboard", headers=a_headers)
        self.assertEqual(dash_resp.status_code, 200)
        self.assertGreaterEqual(dash_resp.get_json()["stats"]["total_users"], 7)

        ana_resp = self.client.get("/api/admin/analytics", headers=a_headers)
        self.assertEqual(ana_resp.status_code, 200)
        self.assertIn("fairness_audit", ana_resp.get_json())

        act_resp = self.client.get("/api/admin/activity", headers=a_headers)
        self.assertEqual(act_resp.status_code, 200)
        self.assertGreater(len(act_resp.get_json()), 0)

    def test_09_audit_security_ai_parser_reschedule_hire_and_db_consistency(self):
        # 1. Resume parser accuracy: no false positive on 'me'/'be' and overlapping spans merged
        tricky_text = (
            "Please contact me to be considered for software roles. "
            "Software Engineer at AlphaCorp (Jan 2022 - Dec 2023). "
            "Part-time Mentor at CodeClub (Jun 2022 - Aug 2022)."
        )
        self.assertIsNone(extract_education(tricky_text))
        edu_res = extract_education("Graduated with M.Tech in Computer Science and B.E in IT")
        self.assertIsNotNone(edu_res)
        self.assertTrue(edu_res.startswith("Master"))
        merged_exp = extract_experience_years(tricky_text)
        self.assertGreaterEqual(merged_exp, 1.8)
        self.assertLessEqual(merged_exp, 2.2)

        # 2. Fake PDF magic-header upload rejected (400) & no orphan file created
        c_headers = self._headers(self.new_cand_token)
        upload_dir = app.config["UPLOAD_FOLDER"]
        before_files = set(os.listdir(upload_dir)) if os.path.exists(upload_dir) else set()
        fake_pdf = (io.BytesIO(b"NOT_A_PDF_SCRIPT_PAYLOAD"), "malicious.pdf")
        fake_resp = self.client.post(
            "/api/candidate/resume/upload",
            data={"file": fake_pdf},
            content_type="multipart/form-data",
            headers=c_headers,
        )
        self.assertEqual(fake_resp.status_code, 400)
        self.assertIn("Invalid PDF file signature", fake_resp.get_json()["error"])
        after_files = set(os.listdir(upload_dir)) if os.path.exists(upload_dir) else set()
        self.assertEqual(before_files, after_files)

        # 3. Negative / invalid experience range validation on job creation & profile update
        r_headers = self._headers(self.new_rec_token)
        bad_job = self.client.post(
            "/api/recruiter/jobs",
            json={
                "title": "Invalid Range Role",
                "description": "Test desc",
                "qualifications": "Test qual",
                "min_experience_years": 6,
                "max_experience_years": 2,
            },
            headers=r_headers,
        )
        self.assertEqual(bad_job.status_code, 400)
        bad_prof = self.client.put("/api/candidate/profile", json={"years_experience": -3}, headers=c_headers)
        self.assertEqual(bad_prof.status_code, 400)

        # 4. Reschedule second interview -> sends notification & preserves Jitsi room link
        iv2_id = self.__class__.test_interview2_id
        resched_resp = self.client.put(
            f"/api/recruiter/interviews/{iv2_id}",
            json={
                "status": "rescheduled",
                "scheduled_at": "2027-02-01T15:30:00",
                "feedback": "Moved to afternoon slot",
            },
            headers=r_headers,
        )
        self.assertEqual(resched_resp.status_code, 200)
        self.assertEqual(resched_resp.get_json()["interview"]["status"], "rescheduled")
        # Email service must NEVER claim delivery succeeded when MAIL_ENABLED=false
        self.assertFalse(resched_resp.get_json()["email_notification"]["sent"])

        # Cancel second interview -> candidate notification created & joining cancelled room returns 400
        cancel_resp = self.client.put(
            f"/api/recruiter/interviews/{iv2_id}",
            json={"status": "cancelled"},
            headers=r_headers,
        )
        self.assertEqual(cancel_resp.status_code, 200)
        self.assertEqual(cancel_resp.get_json()["interview"]["status"], "cancelled")
        blocked_join = self.client.get(f"/api/auth/interviews/{iv2_id}/access", headers=c_headers)
        self.assertEqual(blocked_join.status_code, 400)

        # 5. Full Hiring Decision ('hired') -> candidate notification created & email honesty verified
        app_id = self.__class__.test_app_id
        hire_resp = self.client.put(
            f"/api/recruiter/applications/{app_id}/status",
            json={"status": "hired", "recruiter_notes": "Offer extended after final round"},
            headers=r_headers,
        )
        self.assertEqual(hire_resp.status_code, 200)
        self.assertEqual(hire_resp.get_json()["application"]["status"], "hired")
        self.assertFalse(hire_resp.get_json()["email_notification"]["sent"])

        cand_notifs = self.client.get("/api/candidate/notifications", headers=c_headers).get_json()
        titles = [n["title"] for n in cand_notifs]
        self.assertIn("Interview Rescheduled", titles)
        self.assertIn("Interview Cancelled", titles)
        self.assertIn("Application Status: Hired", titles)

        # 6. Direct SMTP helper honesty when disabled
        with app.app_context():
            app.config["MAIL_ENABLED"] = False
            mail_res = send_real_email("test@example.com", "Test", "Body")
            self.assertFalse(mail_res["sent"])

            # 7. MySQL 13-table schema & referential integrity check
            expected_tables = {
                "users", "candidate_profiles", "recruiter_profiles", "resumes",
                "skills", "candidate_skills", "jobs", "job_skills",
                "applications", "matching_results", "notifications",
                "interview_records", "activity_logs",
            }
            rows = db.session.execute(text("SHOW TABLES")).fetchall()
            actual_tables = {r[0] for r in rows}
            self.assertTrue(expected_tables.issubset(actual_tables))
            orphan_apps = db.session.execute(
                text("SELECT COUNT(*) FROM applications a LEFT JOIN jobs j ON a.job_id = j.id WHERE j.id IS NULL")
            ).scalar()
            self.assertEqual(orphan_apps, 0)

    def test_10_phase2a_production_config_and_cors(self):
        # 1. Production secret enforcement rejects missing, short, or dev default secrets
        with self.assertRaises(RuntimeError):
            validate_production_settings("production", "", "a" * 40)
        with self.assertRaises(RuntimeError):
            validate_production_settings("production", "talentmatch-ai-secret-key-2026-dev", "b" * 40)
        with self.assertRaises(RuntimeError):
            validate_production_settings("production", "a" * 40, "short-key")
        with self.assertRaises(RuntimeError):
            validate_production_settings("production", "a" * 40, "b" * 40, raw_cors_origins="*")

        # Valid strong secrets + explicit origin succeed
        validate_production_settings("production", "a" * 40, "b" * 40, raw_cors_origins="https://app.vercel.app")

        # 2. DATABASE_URL normalization, special-char password encoding, & MYSQL_SSL_CA pooling configuration
        self.assertEqual(
            build_database_uri(database_url="mysql://u:p@cloud.mysql.internal:3306/prod_db"),
            "mysql+pymysql://u:p@cloud.mysql.internal:3306/prod_db",
        )
        encoded_uri = build_database_uri(
            database_url="",
            mysql_user="prefix.root",
            mysql_password="P@ss:w#rd/123",
            mysql_host="tidb.example.com",
            mysql_port="4000",
            mysql_db="talentmatch",
        )
        from sqlalchemy.engine import make_url
        parsed_uri = make_url(encoded_uri)
        self.assertEqual(parsed_uri.host, "tidb.example.com")
        self.assertEqual(parsed_uri.port, 4000)
        self.assertEqual(parsed_uri.database, "talentmatch")
        self.assertEqual(parsed_uri.password, "P@ss:w#rd/123")
        ssl_opts = build_engine_options(ssl_ca="/etc/ssl/certs/ca.pem")
        self.assertTrue(ssl_opts["pool_pre_ping"])
        self.assertEqual(ssl_opts["connect_args"]["ssl"], {"ca": "/etc/ssl/certs/ca.pem"})
        self.assertEqual(ssl_opts["connect_args"]["connect_timeout"], 15)

        # 3. CORS origin parsing never returns wildcard '*' and strips slashes
        self.assertEqual(
            parse_cors_origins("https://my-app.vercel.app/, *", app_env="production"),
            ["https://my-app.vercel.app"],
        )
        self.assertEqual(
            parse_cors_origins("", app_env="development"),
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )

        # 4. Live CORS enforcement on /api/health (allowed vs untrusted origin)
        allowed_resp = self.client.get("/api/health", headers={"Origin": "http://localhost:5173"})
        self.assertEqual(allowed_resp.status_code, 200)
        self.assertEqual(allowed_resp.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173")
        self.assertEqual(allowed_resp.headers.get("Access-Control-Allow-Credentials"), "true")

        blocked_resp = self.client.get("/api/health", headers={"Origin": "https://untrusted.example.com"})
        self.assertIsNone(blocked_resp.headers.get("Access-Control-Allow-Origin"))

        # 5. Subprocess production startup check: fails without secrets, succeeds with valid prod env
        backend_dir = os.path.dirname(os.path.abspath(__file__))
        base_env = os.environ.copy()
        base_env["FLASK_ENV"] = "production"
        base_env.pop("SECRET_KEY", None)
        base_env.pop("JWT_SECRET_KEY", None)

        fail_proc = subprocess.run(
            [sys.executable, "-c", "import app"],
            cwd=backend_dir,
            env=base_env,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(fail_proc.returncode, 0)
        self.assertIn("Production configuration error", fail_proc.stderr)

        valid_env = base_env.copy()
        valid_env["SECRET_KEY"] = "prod_flask_secret_key_9f8a7b6c5d4e3f2a1b0c9d8e7f6a"
        valid_env["JWT_SECRET_KEY"] = "prod_jwt_secret_key_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c"
        valid_env["DATABASE_URL"] = "mysql+pymysql://u:p@db.example.com:3306/talentmatch"
        valid_env["CORS_ORIGINS"] = "https://talentmatch.vercel.app"

        ok_proc = subprocess.run(
            [
                sys.executable,
                "-c",
                "import app; c = app.app.config; "
                "assert callable(app.app); "
                "assert c['AUTO_CREATE_TABLES'] is False; "
                "assert c['RUN_SEED_ON_BOOT'] is False; "
                "assert c['ENABLE_DEMO_LOGIN'] is False; "
                "assert c['CORS_ORIGINS'] == ['https://talentmatch.vercel.app']; "
                "print('PROD_IMPORT_OK')",
            ],
            cwd=backend_dir,
            env=valid_env,
            capture_output=True,
            text=True,
        )
        self.assertEqual(ok_proc.returncode, 0, msg=ok_proc.stderr)
        self.assertIn("PROD_IMPORT_OK", ok_proc.stdout)
        self.assertNotIn(valid_env["SECRET_KEY"], ok_proc.stdout)
        self.assertNotIn(valid_env["JWT_SECRET_KEY"], ok_proc.stdout)

        # 6. Production mode refuses silent 127.0.0.1 fallback when neither DATABASE_URL nor MYSQL_HOST is set
        no_db_env = base_env.copy()
        no_db_env["SECRET_KEY"] = valid_env["SECRET_KEY"]
        no_db_env["JWT_SECRET_KEY"] = valid_env["JWT_SECRET_KEY"]
        no_db_env.pop("DATABASE_URL", None)
        no_db_env.pop("MYSQL_HOST", None)
        no_db_proc = subprocess.run(
            [sys.executable, "-c", "import app"],
            cwd=backend_dir,
            env=no_db_env,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(no_db_proc.returncode, 0)
        self.assertIn("refusing 127.0.0.1 fallback", no_db_proc.stderr)

        # 7. Discrete MYSQL_HOST resolves properly & logs safe diagnostics without leaking secrets
        tidb_env = no_db_env.copy()
        tidb_env["MYSQL_HOST"] = "gateway01.ap-southeast-1.prod.aws.tidbcloud.com"
        tidb_env["MYSQL_PORT"] = "4000"
        tidb_env["MYSQL_USER"] = "prefix.root"
        tidb_env["MYSQL_PASSWORD"] = "SuperSecret!@#"
        tidb_env["MYSQL_DB"] = "talentmatch"
        tidb_proc = subprocess.run(
            [sys.executable, "-c", "import app"],
            cwd=backend_dir,
            env=tidb_env,
            capture_output=True,
            text=True,
        )
        self.assertEqual(tidb_proc.returncode, 0, msg=tidb_proc.stderr)
        self.assertIn("db_source=MYSQL_* db_host=gateway01.ap-southeast-1.prod.aws.tidbcloud.com db_port=4000 db_name=talentmatch", tidb_proc.stdout)
        self.assertNotIn("SuperSecret!@#", tidb_proc.stdout + tidb_proc.stderr)
        self.assertNotIn(tidb_env["SECRET_KEY"], tidb_proc.stdout + tidb_proc.stderr)

    def test_11_phase2b_pdf_security_storage_and_jitsi_domain(self):
        # 1. Query-string JWT disabled
        self.assertEqual(app.config["JWT_TOKEN_LOCATION"], ["headers"])

        c_headers = self._headers(self.new_cand_token)
        r_headers = self._headers(self.new_rec_token)
        res_list = self.client.get("/api/candidate/resume", headers=c_headers).get_json()
        self.assertGreater(len(res_list), 0)
        resume_id = res_list[0]["id"]
        cand_id = res_list[0]["candidate_id"]

        # 2. Protected PDF preview rejects query-string ?token=, invalid JWT, and missing token
        cand_preview_url = f"/api/candidate/resume/{resume_id}/preview"
        rec_preview_url = f"/api/recruiter/candidates/{cand_id}/resume/preview?resume_id={resume_id}"

        self.assertEqual(self.client.get(f"{cand_preview_url}?token={self.new_cand_token}").status_code, 401)
        self.assertEqual(self.client.get(f"{rec_preview_url}&token={self.new_rec_token}").status_code, 401)
        self.assertEqual(
            self.client.get(cand_preview_url, headers={"Authorization": "Bearer invalid.jwt.token"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.get(rec_preview_url, headers={"Authorization": "Bearer invalid.jwt.token"}).status_code,
            401,
        )
        self.assertEqual(self.client.get(cand_preview_url).status_code, 401)
        self.assertEqual(self.client.get(rec_preview_url, headers=c_headers).status_code, 403)

        # Authorization header succeeds for both candidate & recruiter
        c_pdf = self.client.get(cand_preview_url, headers=c_headers)
        self.assertEqual(c_pdf.status_code, 200)
        self.assertEqual(c_pdf.mimetype, "application/pdf")
        self.assertTrue(c_pdf.data.startswith(b"%PDF-"))
        c_pdf.close()

        r_pdf = self.client.get(rec_preview_url, headers=r_headers)
        self.assertEqual(r_pdf.status_code, 200)
        self.assertEqual(r_pdf.mimetype, "application/pdf")
        self.assertTrue(r_pdf.data.startswith(b"%PDF-"))
        r_pdf.close()

        # 3. Configurable UPLOAD_FOLDER resolution across container/disk mounts (e.g. /var/data/uploads/resumes)
        with tempfile.TemporaryDirectory() as mount_dir:
            stored_file = os.path.join(mount_dir, "mounted_resume.pdf")
            with open(stored_file, "wb") as fp:
                fp.write(b"%PDF-1.4 sample persistent mount test")
            fake_resume = Resume(file_path="/old/ephemeral/path/mounted_resume.pdf", file_name="mounted_resume.pdf")
            prev_upload_dir = app.config["UPLOAD_FOLDER"]
            try:
                app.config["UPLOAD_FOLDER"] = mount_dir
                with app.app_context():
                    resolved = resolve_resume_file_path(fake_resume)
                self.assertEqual(resolved, stored_file)
            finally:
                app.config["UPLOAD_FOLDER"] = prev_upload_dir

        # 4. Configurable JITSI_DOMAIN propagates across scheduling and access endpoints
        self.assertEqual(normalize_jitsi_domain("https://custom.jitsi.example.com/"), "custom.jitsi.example.com")
        prev_jitsi = app.config.get("JITSI_DOMAIN")
        try:
            app.config["JITSI_DOMAIN"] = "video.talentmatch.example.com"
            iv_resp = self.client.post(
                f"/api/recruiter/applications/{self.test_app_id}/interview",
                json={
                    "scheduled_at": "2027-03-01T10:00:00",
                    "interview_mode": "Video Call",
                    "feedback": "Configurable Jitsi domain verification",
                },
                headers=r_headers,
            )
            self.assertEqual(iv_resp.status_code, 201)
            iv_obj = iv_resp.get_json()["interview"]
            self.assertTrue(iv_obj["meeting_link"].startswith("https://video.talentmatch.example.com/TalentMatchAI-Int-"))
            self.assertNotIn("meet.jit.si", iv_obj["meeting_link"])

            iv_id = iv_obj["id"]
            c_acc = self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=c_headers).get_json()
            r_acc = self.client.get(f"/api/auth/interviews/{iv_id}/access", headers=r_headers).get_json()
            self.assertEqual(c_acc["jitsi_domain"], "video.talentmatch.example.com")
            self.assertEqual(r_acc["jitsi_domain"], "video.talentmatch.example.com")
            self.assertEqual(c_acc["room_name"], r_acc["room_name"])
            self.assertTrue(c_acc["room_name"].startswith("TalentMatchAI-Int-"))
        finally:
            app.config["JITSI_DOMAIN"] = prev_jitsi

    def test_12_performance_caching_and_no_n_plus_one(self):
        # Prime any missing seeded matches once before measuring steady-state GET navigation
        c_headers = self._headers(self.cand_token)
        r_headers = self._headers(self.rec_token)
        a_headers = self._headers(self.admin_token)

        self.client.get("/api/candidate/recommendations?refresh=true", headers=c_headers)
        self.client.get("/api/recruiter/jobs/1/ranked-candidates", headers=r_headers)

        recorded = []

        def _capture_sql(conn, cursor, statement, parameters, context, executemany):
            recorded.append(statement)

        with app.app_context():
            event.listen(db.engine, "before_cursor_execute", _capture_sql)
        try:
            endpoints = [
                ("CAND_DASHBOARD", "/api/candidate/dashboard", c_headers, 15, True),
                ("CAND_RECS", "/api/candidate/recommendations", c_headers, 8, True),
                ("CAND_MATCH_RESULTS", "/api/candidate/matching-results", c_headers, 8, True),
                ("CAND_JOBS", "/api/candidate/jobs", c_headers, 8, True),
                ("REC_DASHBOARD", "/api/recruiter/dashboard", r_headers, 12, True),
                ("REC_RANKED_JOB1", "/api/recruiter/jobs/1/ranked-candidates", r_headers, 16, True),
                (
                    "REC_RANKED_DEFAULT_PARAMS",
                    "/api/recruiter/jobs/1/ranked-candidates?applicants_only=true&w_skills=0.5&w_experience=0.2&w_education=0.1&w_text=0.2",
                    r_headers,
                    16,
                    True,
                ),
                ("ADMIN_ANALYTICS", "/api/admin/analytics", a_headers, 8, True),
                ("ADMIN_CANDIDATES", "/api/admin/candidates", a_headers, 5, True),
            ]
            for label, path, hdrs, max_q, no_match_writes in endpoints:
                recorded.clear()
                resp = self.client.get(path, headers=hdrs)
                self.assertEqual(resp.status_code, 200, msg=f"{label} failed: {resp.get_json()}")
                q_count = len(recorded)
                self.assertLessEqual(
                    q_count,
                    max_q,
                    msg=f"{label} executed {q_count} SQL queries (expected <= {max_q})",
                )
                if no_match_writes:
                    writes = [
                        s for s in recorded
                        if ("matching_results" in s.lower() and s.lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE")))
                    ]
                    self.assertEqual(writes, [], msg=f"{label} wrote to matching_results on read-only GET: {writes}")

            # Verify cached recommendation scores match fresh recomputation (?refresh=true)
            cached_recs = self.client.get("/api/candidate/recommendations", headers=c_headers).get_json()
            fresh_recs = self.client.get("/api/candidate/recommendations?refresh=true", headers=c_headers).get_json()
            self.assertEqual(len(cached_recs), len(fresh_recs))
            for c_item, f_item in zip(cached_recs, fresh_recs):
                self.assertEqual(c_item["job"]["id"], f_item["job"]["id"])
                self.assertEqual(c_item["match"]["overall_score"], f_item["match"]["overall_score"])
        finally:
            with app.app_context():
                event.remove(db.engine, "before_cursor_execute", _capture_sql)

        # Verify job update invalidates stale cached matches and triggers fresh calculation
        nc_headers = self._headers(self.new_cand_token)
        nr_headers = self._headers(self.new_rec_token)
        before_recs = self.client.get("/api/candidate/recommendations", headers=nc_headers).get_json()
        before_match = next(r["match"] for r in before_recs if r["job"]["id"] == self.test_job_id)

        upd_resp = self.client.put(
            f"/api/recruiter/jobs/{self.test_job_id}",
            json={
                "required_skills": [
                    {"skill_name": "Python", "is_mandatory": True},
                    {"skill_name": "Flask", "is_mandatory": True},
                    {"skill_name": "Kubernetes", "is_mandatory": True},
                ]
            },
            headers=nr_headers,
        )
        self.assertEqual(upd_resp.status_code, 200)

        after_recs = self.client.get("/api/candidate/recommendations", headers=nc_headers).get_json()
        after_match = next(r["match"] for r in after_recs if r["job"]["id"] == self.test_job_id)
        self.assertIsNotNone(after_match.get("id"))
        self.assertIn("Kubernetes", after_match["missing_skills"])
        self.assertNotEqual(before_match["overall_score"], after_match["overall_score"])

        # Existing applicant's match_result on /recruiter/applications must be immediately updated after job edit
        rec_apps = self.client.get(f"/api/recruiter/applications?job_id={self.test_job_id}", headers=nr_headers).get_json()
        self.assertTrue(len(rec_apps) >= 1)
        self.assertIsNotNone(rec_apps[0]["match_result"])
        self.assertIn("Kubernetes", rec_apps[0]["match_result"]["missing_skills"])

        # Deactivating a job while candidate updates profile must invalidate stale inactive cache
        self.client.put(f"/api/admin/jobs/{self.test_job_id}/toggle", headers=a_headers)
        prof_upd = self.client.put(
            "/api/candidate/profile",
            json={
                "skills": [
                    {"skill_name": "Python", "proficiency": "Expert", "years_used": 3.0},
                    {"skill_name": "Flask", "proficiency": "Advanced", "years_used": 2.0},
                    {"skill_name": "Kubernetes", "proficiency": "Advanced", "years_used": 2.0},
                ]
            },
            headers=nc_headers,
        )
        self.assertEqual(prof_upd.status_code, 200)
        self.client.put(f"/api/admin/jobs/{self.test_job_id}/toggle", headers=a_headers)
        reactivated_recs = self.client.get("/api/candidate/recommendations", headers=nc_headers).get_json()
        reactivated_match = next(r["match"] for r in reactivated_recs if r["job"]["id"] == self.test_job_id)
        self.assertNotIn("Kubernetes", reactivated_match["missing_skills"])
        self.assertGreater(reactivated_match["overall_score"], after_match["overall_score"])

    def test_13_application_submission_and_admin_visibility_regression(self):
        nc_headers = self._headers(self.new_cand_token)
        nr_headers = self._headers(self.new_rec_token)
        a_headers = self._headers(self.admin_token)

        baseline_admin = self.client.get("/api/admin/dashboard", headers=a_headers)
        self.assertEqual(baseline_admin.status_code, 200)
        baseline_count = baseline_admin.get_json()["stats"]["total_applications"]

        # Create a fresh open job and an inactive job
        open_job_resp = self.client.post(
            "/api/recruiter/jobs",
            json={
                "title": "E2E Regression Cloud Engineer",
                "description": "Python Flask Docker Kubernetes",
                "qualifications": "B.Tech CS",
                "min_experience_years": 1,
                "max_experience_years": 5,
                "required_education": "Bachelor",
                "is_active": True,
                "required_skills": [{"skill_name": "Python", "is_mandatory": True}],
            },
            headers=nr_headers,
        )
        self.assertEqual(open_job_resp.status_code, 201)
        open_job_id = open_job_resp.get_json()["job"]["id"]
        self.created_job_ids.append(open_job_id)

        closed_job_resp = self.client.post(
            "/api/recruiter/jobs",
            json={
                "title": "E2E Closed Position",
                "description": "Python SQL",
                "qualifications": "B.Tech CS",
                "is_active": False,
                "required_skills": [{"skill_name": "Python", "is_mandatory": True}],
            },
            headers=nr_headers,
        )
        self.assertEqual(closed_job_resp.status_code, 201)
        closed_job_id = closed_job_resp.get_json()["job"]["id"]
        self.created_job_ids.append(closed_job_id)

        # Failed submissions must return non-201 errors and never add rows
        unauth_resp = self.client.post(f"/api/candidate/jobs/{open_job_id}/apply", json={"cover_note": "no auth"})
        self.assertEqual(unauth_resp.status_code, 401)
        self.assertIn("error", unauth_resp.get_json())

        wrong_role_resp = self.client.post(
            f"/api/candidate/jobs/{open_job_id}/apply",
            json={"cover_note": "recruiter role"},
            headers=nr_headers,
        )
        self.assertEqual(wrong_role_resp.status_code, 403)
        self.assertIn("error", wrong_role_resp.get_json())

        closed_resp = self.client.post(
            f"/api/candidate/jobs/{closed_job_id}/apply",
            json={"cover_note": "closed"},
            headers=nc_headers,
        )
        self.assertEqual(closed_resp.status_code, 400)
        self.assertIn("error", closed_resp.get_json())

        missing_resp = self.client.post(
            "/api/candidate/jobs/9999999/apply",
            json={"cover_note": "missing"},
            headers=nc_headers,
        )
        self.assertEqual(missing_resp.status_code, 404)
        self.assertIn("error", missing_resp.get_json())

        # Count must remain unchanged after all failed attempts
        mid_admin = self.client.get("/api/admin/dashboard", headers=a_headers).get_json()
        self.assertEqual(mid_admin["stats"]["total_applications"], baseline_count)

        # Valid application submission returns 201 and refreshes candidate + admin views
        ok_resp = self.client.post(
            f"/api/candidate/jobs/{open_job_id}/apply",
            json={"cover_note": "Strong Python and Flask background"},
            headers=nc_headers,
        )
        self.assertEqual(ok_resp.status_code, 201)
        ok_data = ok_resp.get_json()
        created_app_id = ok_data["application"]["id"]
        self.assertEqual(ok_data["application"]["status"], "applied")

        # Duplicate application fails with 409 and does not create another row
        dup_resp = self.client.post(
            f"/api/candidate/jobs/{open_job_id}/apply",
            json={"cover_note": "duplicate"},
            headers=nc_headers,
        )
        self.assertEqual(dup_resp.status_code, 409)
        self.assertIn("error", dup_resp.get_json())

        # Candidate job detail & dashboard reflect the confirmed application
        job_detail = self.client.get(f"/api/candidate/jobs/{open_job_id}", headers=nc_headers)
        self.assertEqual(job_detail.status_code, 200)
        self.assertTrue(job_detail.get_json()["already_applied"])
        self.assertEqual(job_detail.get_json()["application"]["id"], created_app_id)

        cand_dash = self.client.get("/api/candidate/dashboard", headers=nc_headers)
        self.assertEqual(cand_dash.status_code, 200)
        self.assertTrue(any(a["id"] == created_app_id for a in cand_dash.get_json()["recent_applications"]))

        # Admin dashboard and applications list reflect the exact persisted count and row
        after_admin = self.client.get("/api/admin/dashboard", headers=a_headers).get_json()
        self.assertEqual(after_admin["stats"]["total_applications"], baseline_count + 1)

        admin_apps_resp = self.client.get("/api/admin/applications", headers=a_headers)
        self.assertEqual(admin_apps_resp.status_code, 200)
        admin_apps = admin_apps_resp.get_json()
        self.assertEqual(len(admin_apps), baseline_count + 1)
        matched_app = next((a for a in admin_apps if a["id"] == created_app_id), None)
        self.assertIsNotNone(matched_app)
        self.assertIsNotNone(matched_app["match_result"])
        self.assertEqual(matched_app["job_title"], "E2E Regression Cloud Engineer")

        # Non-admin blocked from /api/admin/applications
        self.assertEqual(self.client.get("/api/admin/applications", headers=nc_headers).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/applications").status_code, 401)

    def test_14_temporary_admin_provisioning_security(self):
        from concurrent.futures import ThreadPoolExecutor

        provision_url = "/api/auth/provision-admin"
        target_email = "platform.admin@talentmatch.ai"
        strong_secret = "ProvSec-" + uuid.uuid4().hex + "-Random99"
        admin_pw = "Adm!nProv#2026Secure"

        # Verify strict disposable test database isolation before inspecting accounts
        resolved_uri = make_url(app.config["SQLALCHEMY_DATABASE_URI"])
        self.assertIn(resolved_uri.host, ("127.0.0.1", "localhost"))
        self.assertEqual(resolved_uri.database, _TEST_DB_NAME)

        # Snapshot existing accounts to ensure they remain completely unchanged
        with app.app_context():
            existing_before = {
                u.email: (u.role, u.is_active, u.password_hash)
                for u in User.query.filter(
                    User.email.in_(["admin@talentmatch.ai", "candidate@talentmatch.ai", "recruiter@talentmatch.ai"])
                ).all()
            }
            self.assertIsNone(
                User.query.filter_by(email=target_email).first(),
                msg="Isolated disposable test DB unexpectedly already contains target_email",
            )

        prev_env = os.environ.get("ADMIN_PROVISION_SECRET")
        created_admin_id = None
        try:
            # 1. Disabled when secret is missing or < 32 chars
            os.environ.pop("ADMIN_PROVISION_SECRET", None)
            r_unset = self.client.post(provision_url, json={"email": target_email, "password": admin_pw})
            self.assertEqual(r_unset.status_code, 404)

            os.environ["ADMIN_PROVISION_SECRET"] = "too-short-secret"
            r_short = self.client.post(
                provision_url,
                headers={"X-Provision-Secret": "too-short-secret"},
                json={"email": target_email, "password": admin_pw},
            )
            self.assertEqual(r_short.status_code, 404)

            # 2. Configure valid >= 32 char secret
            os.environ["ADMIN_PROVISION_SECRET"] = strong_secret

            # Missing or incorrect X-Provision-Secret header rejected with 403
            r_missing_hdr = self.client.post(provision_url, json={"email": target_email, "password": admin_pw})
            self.assertEqual(r_missing_hdr.status_code, 403)
            r_bad_hdr = self.client.post(
                provision_url,
                headers={"X-Provision-Secret": "wrong-secret-" + uuid.uuid4().hex},
                json={"email": target_email, "password": admin_pw},
            )
            self.assertEqual(r_bad_hdr.status_code, 403)

            # Strict email allowlisting rejects admin@talentmatch.ai, candidates, recruiters, etc.
            for forbidden_email in ["admin@talentmatch.ai", "candidate@talentmatch.ai", "other.admin@talentmatch.ai"]:
                r_forbid = self.client.post(
                    provision_url,
                    headers={"X-Provision-Secret": strong_secret},
                    json={"email": forbidden_email, "password": admin_pw},
                )
                self.assertEqual(r_forbid.status_code, 403)

            # Reject password < 12 characters
            r_weak_pw = self.client.post(
                provision_url,
                headers={"X-Provision-Secret": strong_secret},
                json={"email": target_email, "password": "Short123"},
            )
            self.assertEqual(r_weak_pw.status_code, 400)

            # Reject non-string or over-length full_name values (int, array, object, > 150 chars)
            for bad_name in [123, ["Admin"], {"name": "Admin"}, "A" * 151]:
                r_bad_name = self.client.post(
                    provision_url,
                    headers={"X-Provision-Secret": strong_secret},
                    json={"full_name": bad_name, "email": target_email, "password": admin_pw},
                )
                self.assertEqual(r_bad_name.status_code, 400)
                self.assertIn("error", r_bad_name.get_json())

            # 3. Concurrent provisioning race creates strictly one row (one 201, one 409)
            def _attempt_create():
                local_client = app.test_client()
                return local_client.post(
                    provision_url,
                    headers={"X-Provision-Secret": strong_secret},
                    json={"full_name": "Platform Administrator", "email": target_email, "password": admin_pw},
                )

            with ThreadPoolExecutor(max_workers=2) as pool:
                futures = [pool.submit(_attempt_create) for _ in range(2)]
                race_resps = [f.result() for f in futures]

            statuses = sorted(resp.status_code for resp in race_resps)
            self.assertEqual(statuses, [201, 409], msg=f"Unexpected race statuses: {statuses}")

            created_resp = next(resp for resp in race_resps if resp.status_code == 201)
            created_json = created_resp.get_json()
            created_admin_id = created_json["user"]["id"]
            self.assertEqual(created_json["user"]["email"], target_email)
            self.assertEqual(created_json["user"]["role"], "admin")
            self.assertTrue(created_json["user"]["is_active"])
            self.assertNotIn("password_hash", created_json["user"])

            # Explicit sequential duplicate call also returns 409
            r_dup = self.client.post(
                provision_url,
                headers={"X-Provision-Secret": strong_secret},
                json={"email": target_email, "password": admin_pw},
            )
            self.assertEqual(r_dup.status_code, 409)

            # Verify no secrets or passwords leaked into ActivityLog
            with app.app_context():
                self.assertEqual(User.query.filter_by(email=target_email).count(), 1)
                prov_logs = ActivityLog.query.filter(
                    ActivityLog.action.in_(["ADMIN_PROVISIONED", "ADMIN_PROVISION_DENIED"])
                ).order_by(ActivityLog.created_at.desc()).limit(10).all()
                for entry in prov_logs:
                    details = entry.details or ""
                    self.assertNotIn(strong_secret, details)
                    self.assertNotIn(admin_pw, details)

            # 4. Provisioned admin can sign in and verify role + active status safely
            login_resp = self.client.post(
                "/api/auth/login",
                json={"email": target_email, "password": admin_pw, "role": "admin"},
            )
            self.assertEqual(login_resp.status_code, 200)
            new_admin_token = login_resp.get_json()["access_token"]
            na_headers = self._headers(new_admin_token)

            me_resp = self.client.get("/api/auth/me", headers=na_headers)
            self.assertEqual(me_resp.status_code, 200)
            self.assertEqual(me_resp.get_json()["role"], "admin")
            self.assertTrue(me_resp.get_json()["is_active"])

            users_resp = self.client.get("/api/admin/users?role=admin", headers=na_headers)
            self.assertEqual(users_resp.status_code, 200)
            self.assertTrue(any(u["email"] == target_email and u["is_active"] for u in users_resp.get_json()))

            # Existing accounts remained completely untouched
            with app.app_context():
                for em, prev_vals in existing_before.items():
                    cur = User.query.filter_by(email=em).first()
                    self.assertIsNotNone(cur)
                    self.assertEqual((cur.role, cur.is_active, cur.password_hash), prev_vals)

            # 5. Removing env secret disables the endpoint immediately
            os.environ.pop("ADMIN_PROVISION_SECRET", None)
            r_after_disable = self.client.post(
                provision_url,
                headers={"X-Provision-Secret": strong_secret},
                json={"email": target_email, "password": admin_pw},
            )
            self.assertEqual(r_after_disable.status_code, 404)
        finally:
            if prev_env is None:
                os.environ.pop("ADMIN_PROVISION_SECRET", None)
            else:
                os.environ["ADMIN_PROVISION_SECRET"] = prev_env
            if created_admin_id is not None:
                with app.app_context():
                    prov_u = db.session.get(User, created_admin_id)
                    if prov_u and prov_u.email == target_email:
                        db.session.delete(prov_u)
                        db.session.commit()


if __name__ == "__main__":
    unittest.main(verbosity=2)
