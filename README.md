# AI-Powered Recruitment and Talent Matching Platform (`TalentMatch AI`)

**B.Tech CSE Final Year Project** — Full-Stack, Role-Based Recruitment Platform powered by **Python Flask**, **MySQL 8.0**, **React + Vite + Tailwind CSS**, **PyMuPDF**, and **Scikit-learn (TF-IDF + Cosine Similarity)**.

---

## 1. Architecture & Tech Stack

- **Frontend**: React.js (Vite), Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts
- **Backend**: Python Flask, Flask REST API, Flask-JWT-Extended (RBAC), Flask-CORS, SQLAlchemy, Werkzeug Password Hashing
- **Database**: MySQL 8.0 (13 Normalized Tables in 3NF with Foreign Keys, Unique Constraints, and Indexes)
- **AI / ML Engine (`backend/ai_engine/`)**:
  - **PDF Resume Parsing**: PyMuPDF (`fitz`), Regex email/phone extraction, configurable skill dictionary matching, academic education detection, and experience year estimation.
  - **Explainable AI Matching**: Scikit-learn `TfidfVectorizer` + `cosine_similarity` combined with weighted domain compatibility:
    - Skills Match: `50%` (default, configurable)
    - Experience Match: `20%`
    - Education Match: `10%`
    - Resume/Job Content Similarity: `20%`
  - **Skill Gap Analysis**: Identifies exact missing skills without false mastery claims and recommends structured learning topics.
  - **Fairness & Responsible AI**: Excludes protected personal attributes (gender, religion, caste, age, photo) from all matching vectors and acts purely as advisory support for human recruiters.

---

## 2. Database Schema (13 Normalized MySQL Tables)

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

## 3. Running the Platform

### Start MySQL 8.0
Ensure MySQL 8.0 is running on `127.0.0.1:3306` with database `ai_recruitment_db`.

### Start Flask Backend (`http://localhost:5000`)
```powershell
cd backend
python app.py
```

### Start React Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm run dev
```

---

## 4. Seeded Portal Credentials

| Portal | Email | Password |
| :--- | :--- | :--- |
| **Candidate Portal** | `candidate@talentmatch.ai` | `Candidate@123` |
| **Recruiter Portal** | `recruiter@talentmatch.ai` | `Recruiter@123` |
| **Admin Portal** | `admin@talentmatch.ai` | `Admin@123` |

*(Quick-fill buttons are also available directly on `/login`.)*

---

## 5. Verification Tests
Run the end-to-end test suite:
```powershell
cd backend
python test_e2e.py
```
