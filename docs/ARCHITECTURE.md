# Architecture & Verification Guide — TalentMatch AI

## 1. System Topology

```text
React + Vite Frontend (:5173)
        │  Axios + JWT Bearer Auth
        ▼
Python Flask REST API (:5000)
   ├── /api/auth/*        (JWT login/register, Werkzeug hashing)
   ├── /api/candidate/*   (RBAC: candidate)
   ├── /api/recruiter/*   (RBAC: recruiter)
   ├── /api/admin/*       (RBAC: admin)
   └── ai_engine/         (PyMuPDF + Scikit-learn TF-IDF + Cosine Similarity)
        │  SQLAlchemy + PyMySQL
        ▼
MySQL 8.0 Database (:3306 / ai_recruitment_db) — 13 Normalized Tables
```

## 2. AI Engine Pipeline (`backend/ai_engine/`)
1. **PDF Resume Parsing (`resume_parser.py`)**: Extracts raw text via PyMuPDF (`fitz`), email & phone via regex, technical skills via `skills_dict.py`, highest academic qualification, and years of experience.
2. **Explainable Matching (`matcher.py`)**:
   - Sanitizes text to strip protected personal attributes (gender, religion, caste, age, marital status).
   - Computes normalized weighted score across: Skills (`50%`), Experience (`20%`), Education (`10%`), and TF-IDF Cosine Similarity (`20%`).
   - Generates missing-skill learning plans without claiming mastery unless evidenced.
3. **Recommendations & Ranking (`recommender.py`)**: Filters out inactive/expired jobs for candidates and ranks applicants for recruiters as human-in-the-loop decision support.

## 3. Running Locally
- Copy `backend/.env.example` to `backend/.env` if customizing credentials.
- Start all services (MySQL 8.0, Flask `:5000`, Vite `:5173`) using `scripts/start_all.ps1`.
- Stop all services cleanly using `scripts/stop_all.ps1`.
- Run automated backend & AI tests: `cd backend && python test_e2e.py`.
