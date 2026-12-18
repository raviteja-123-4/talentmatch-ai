# TalentMatch AI – AI-Powered Recruitment and Talent Matching Platform

**B.Tech CSE Final Year Project** — Full-Stack, Role-Based Recruitment Platform powered by **React + Vite + Tailwind CSS**, **Python Flask**, **Scikit-learn (TF-IDF + Cosine Similarity)**, **PyMuPDF**, and **MySQL 8.0 / TiDB Cloud**.

> **Live Demo:** **[Launch TalentMatch AI Web App](https://talentmatch-ai-three.vercel.app)**

---

## Live Demo & Deployment

| Component | Platform | Public URL |
| :--- | :--- | :--- |
| **Live Frontend** | **Vercel** (React + Vite) | https://talentmatch-ai-three.vercel.app |
| **Backend API** | **Render** (Python Flask + Gunicorn) | https://talentmatch-ai-fseq.onrender.com |
| **Backend Health Check** | **Render** (Service & DB Status) | https://talentmatch-ai-fseq.onrender.com/api/health |
| **Cloud Database** | **TiDB Cloud** (MySQL 8.0-Compatible) | Managed Cloud MySQL Cluster (SSL/TLS) |

### Deployment Architecture
- **Frontend (`Vercel`)**: React 19 + Vite single-page application styled with Tailwind CSS, consuming the Flask REST API via Axios with SPA routing configured in [`frontend/vercel.json`](frontend/vercel.json).
- **Backend (`Render`)**: Python Flask REST API served via Gunicorn (`gunicorn app:app`), implementing JWT Role-Based Access Control (RBAC), CORS protection, secure PDF handling, and the `ai_engine` NLP matching pipeline.
- **Database (`TiDB Cloud` / `MySQL 8.0`)**: Relational database hosting all 13 normalized tables (`utf8mb4`), accessed securely over TLS/SSL via SQLAlchemy and PyMySQL.

> **Service Availability Note:** You can open the backend health endpoint ([`https://talentmatch-ai-fseq.onrender.com/api/health`](https://talentmatch-ai-fseq.onrender.com/api/health)) directly to verify live backend API and database connectivity before signing in (and to wake the Render free-tier instance if it has spun down from inactivity).

---

## Main Features

- **Candidate and Recruiter Authentication**: JWT-secured registration, login, password management, and strict Role-Based Access Control (Candidate, Recruiter, and Admin portals).
- **Resume Upload and AI Resume Parsing**: PDF upload with signature validation, PyMuPDF (`pymupdf`) text extraction, regex contact extraction, academic degree detection, experience calculation, and dictionary-based technical skill extraction with user verification.
- **TF-IDF and Cosine Similarity Matching**: Automated vectorization and cosine similarity comparison between candidate resumes/profiles and job descriptions/qualifications.
- **AI Match Score and Skill Gap Analysis**: Explainable weighted scoring (Skills `50%`, Experience `20%`, Education `10%`, Text Similarity `20%`), missing skill identification, and recommended learning topics — excluding protected demographic attributes from AI scoring.
- **Job Posting and Applications**: Job creation, editing, expiration filtering, job discovery, one-click applying, duplicate prevention, and stage-by-stage application tracking with in-app notifications.
- **Recruiter Applicant Ranking and Shortlisting**: Explainable AI-ranked candidate lists (with configurable scoring weights), resume preview, under-review transitions, shortlisting, hiring decisions, and rejection workflows.
- **Interview Scheduling and Video Meetings**: Unique Jitsi Meet room generation (`Video Call` / `Technical Panel` / `On-site`), protected participant-only meeting access, rescheduling, cancellation, and recruiter-controlled completion status.
- **Admin Dashboard and Analytics**: User activation/deactivation governance, recruiter/job/application oversight, platform hiring analytics, fairness audit metrics, and activity monitoring logs.

---

## Technology Stack

- **Frontend**: React.js (Vite), Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts
- **Backend**: Python Flask, Gunicorn, Flask REST API, Flask-JWT-Extended (RBAC), Flask-CORS, SQLAlchemy, Werkzeug Password Hashing
- **Database**: MySQL 8.0 / TiDB Cloud (13 Normalized Tables with Foreign Keys, Unique Constraints, and Indexes)
- **AI / ML Engine (`backend/ai_engine/`)**: PyMuPDF (`pymupdf`), Scikit-learn (`TfidfVectorizer`, `cosine_similarity`), NumPy, and configurable skill taxonomy

---

## Database Schema (13 Normalized Tables)

Defined in [`backend/database_schema.sql`](backend/database_schema.sql) and [`backend/models.py`](backend/models.py):
1. `users`
2. `candidate_profiles`
3. `recruiter_profiles`
4. `resumes`
5. `skills`
6. `candidate_skills`
7. `jobs`
8. `job_skills`
9. `applications`
10. `matching_results`
11. `notifications`
12. `interview_records`
13. `activity_logs`

---

## Local Development Setup

### 1. Prerequisites & Configuration
- **MySQL 8.0** running locally (default database: `ai_recruitment_db`) or a compatible cloud MySQL/TiDB Cloud database.
- **Backend environment**: Copy [`backend/.env.example`](backend/.env.example) to `backend/.env` and fill in your local/cloud configuration values safely (never commit `.env`). See [`docs/CLOUD_MYSQL_MIGRATION.md`](docs/CLOUD_MYSQL_MIGRATION.md) for cloud MySQL setup details.

### 2. Install & Start Flask Backend (`http://localhost:5000`)
```powershell
cd backend
pip install -r requirements.txt
python app.py
```
*(In local development mode, `seed.py` initializes sample skills, jobs, and local development accounts automatically when `users` is empty; in production, demo login and boot-time seeding are disabled by default.)*

### 3. Install & Start React Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```

---

## Verification & Testing

Run the backend end-to-end integration test suite:
```powershell
cd backend
python test_e2e.py
```

Run frontend lint and production build verification:
```powershell
cd frontend
npm run lint
npm run build
```
