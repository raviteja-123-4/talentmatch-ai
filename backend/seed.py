"""
Database Seeding Script for TalentMatch AI Platform.
Seeds:
- Configurable skills taxonomy into `skills` table
- Admin, 2 Recruiters, and 4 Candidates with Werkzeug hashed passwords
- Real generated PDF resumes on disk parsed via `ai_engine.parse_resume` (PyMuPDF + NLP)
- 6 Jobs (including active & 1 expired/inactive job to validate recommendation filtering)
- Applications, Interview Records, Explainable MatchingResults, Notifications, and Activity Logs
"""

import os
import json
import uuid
from datetime import datetime, timedelta

from models import (
    db,
    User,
    CandidateProfile,
    RecruiterProfile,
    Resume,
    Skill,
    CandidateSkill,
    Job,
    JobSkill,
    Application,
    InterviewRecord,
    Notification,
    ActivityLog,
)
from ai_engine import (
    SKILL_TAXONOMY,
    normalize_skill_name,
    create_pdf_from_text,
    parse_resume,
    compute_and_store_match,
)


def seed_database(upload_folder: str):
    # 1. Seed skills taxonomy
    for item in SKILL_TAXONOMY:
        canon = item["name"]
        existing = Skill.query.filter_by(normalized_name=canon.lower()).first()
        if not existing:
            db.session.add(
                Skill(
                    name=canon,
                    normalized_name=canon.lower(),
                    category=item["category"],
                    learning_resources_json=json.dumps(item["learning_topics"]),
                )
            )
    db.session.commit()

    # Check if users already exist
    if User.query.count() > 0:
        return

    os.makedirs(upload_folder, exist_ok=True)

    # 2. Admin User
    admin = User(full_name="System Administrator", email="admin@talentmatch.ai", role="admin", is_active=True)
    admin.set_password("Admin@123")
    db.session.add(admin)

    # 3. Recruiters
    rec1_user = User(full_name="Ananya Sharma", email="recruiter@talentmatch.ai", role="recruiter", is_active=True)
    rec1_user.set_password("Recruiter@123")
    db.session.add(rec1_user)

    rec2_user = User(full_name="Vikram Nair", email="vikram@cloudscale.io", role="recruiter", is_active=True)
    rec2_user.set_password("Recruiter@123")
    db.session.add(rec2_user)
    db.session.flush()

    rec1 = RecruiterProfile(
        user_id=rec1_user.id,
        company_name="NovaTech AI Systems",
        company_website="https://novatech-ai.example.com",
        company_size="200-500 Employees",
        industry="Artificial Intelligence & SaaS",
        designation="Senior Technical Recruiter",
        location="Bengaluru, India",
        bio="Hiring top-tier full-stack, data science, and cloud engineers building next-gen enterprise AI.",
        verified=True,
    )
    rec2 = RecruiterProfile(
        user_id=rec2_user.id,
        company_name="CloudScale FinTech",
        company_website="https://cloudscale.example.com",
        company_size="500-1000 Employees",
        industry="FinTech & Distributed Systems",
        designation="Lead Talent Partner",
        location="Hyderabad, India",
        bio="Scaling resilient payment infrastructure and ML fraud-detection pipelines.",
        verified=True,
    )
    db.session.add_all([rec1, rec2])
    db.session.flush()

    # 4. Candidates + Real PDF Resumes parsed by PyMuPDF
    candidates_seed = [
        {
            "full_name": "Aarav Mehta",
            "email": "candidate@talentmatch.ai",
            "phone": "+91-9876543210",
            "location": "Hyderabad, India",
            "headline": "Full-Stack Python & Machine Learning Engineer",
            "desired_role": "ML / Full-Stack Engineer",
            "years_experience": 3.5,
            "education_level": "Bachelor",
            "education_details": "B.Tech in Computer Science & Engineering, 2022",
            "summary": "Experienced software engineer specializing in Python, Flask, React, MySQL, Scikit-learn, and NLP text processing systems.",
            "resume_lines": [
                "AARAV MEHTA",
                "Email: candidate@talentmatch.ai | Phone: +91-9876543210 | Location: Hyderabad, India",
                "",
                "SUMMARY",
                "Full-Stack and AI/ML Engineer with 3.5 years of experience building scalable REST APIs using Flask, Python, React, Tailwind CSS, and MySQL.",
                "Designed NLP resume parsing and TF-IDF cosine similarity recommendation pipelines with Scikit-learn and Pandas.",
                "",
                "TECHNICAL SKILLS",
                "Languages & Frameworks: Python, JavaScript, React, Flask, FastAPI, SQLAlchemy, Tailwind CSS",
                "AI & Data: Machine Learning, Scikit-learn, NLP, Pandas, NumPy",
                "Databases & Cloud: MySQL, SQL, Docker, Git, REST API, JWT Security",
                "",
                "EXPERIENCE",
                "Software Engineer - DataBridge Labs (2022 - Present)",
                "- Built Flask REST API microservices secured with JWT authentication and RBAC.",
                "- Engineered TF-IDF document similarity pipelines and SQLAlchemy database schemas in MySQL.",
                "",
                "EDUCATION",
                "B.Tech in Computer Science & Engineering (2018 - 2022)",
            ],
        },
        {
            "full_name": "Priya Verma",
            "email": "priya@talentmatch.ai",
            "phone": "+91-9123456789",
            "location": "Bengaluru, India",
            "headline": "Senior Data Scientist & Deep Learning Specialist",
            "desired_role": "Senior AI/ML Engineer",
            "years_experience": 5.0,
            "education_level": "Master",
            "education_details": "M.Tech in Artificial Intelligence, 2021",
            "summary": "Master's graduate in AI with 5 years of production ML/NLP deployment across PyTorch, TensorFlow, Scikit-learn, Docker, and AWS.",
            "resume_lines": [
                "PRIYA VERMA",
                "Email: priya@talentmatch.ai | Phone: +91-9123456789 | Bengaluru, India",
                "",
                "PROFILE",
                "Senior Data Scientist with 5 years of experience in Machine Learning, Deep Learning, NLP, and MLOps.",
                "",
                "SKILLS",
                "Python, Machine Learning, Deep Learning, Scikit-learn, PyTorch, TensorFlow, NLP, Pandas, NumPy, SQL, PostgreSQL, Docker, Kubernetes, AWS, Git",
                "",
                "EXPERIENCE",
                "Senior ML Engineer - NeuralWave (2021 - Present)",
                "- Deployed NLP transformers and Scikit-learn ranking models containerized with Docker and Kubernetes on AWS.",
                "",
                "EDUCATION",
                "M.Tech in Artificial Intelligence (2019 - 2021)",
            ],
        },
        {
            "full_name": "Rohan Kulkarni",
            "email": "rohan@talentmatch.ai",
            "phone": "+91-9988776655",
            "location": "Pune, India",
            "headline": "Frontend React & UI/UX Developer",
            "desired_role": "Frontend Engineer",
            "years_experience": 2.0,
            "education_level": "Bachelor",
            "education_details": "B.E. in Information Technology, 2024",
            "summary": "Frontend developer crafting responsive React, TypeScript, and Tailwind CSS web applications with data visualizations.",
            "resume_lines": [
                "ROHAN KULKARNI",
                "Email: rohan@talentmatch.ai | Phone: +91-9988776655",
                "",
                "SUMMARY",
                "Frontend Engineer with 2 years of experience building modern web dashboards using React, TypeScript, JavaScript, HTML/CSS, and Tailwind CSS.",
                "",
                "SKILLS",
                "React, TypeScript, JavaScript, Tailwind CSS, HTML/CSS, Data Visualization, Git, REST API",
                "",
                "EDUCATION",
                "B.E. in Information Technology (2020 - 2024)",
            ],
        },
        {
            "full_name": "Sneha Reddy",
            "email": "sneha@talentmatch.ai",
            "phone": "+91-9000112233",
            "location": "Chennai, India",
            "headline": "Backend Java & Cloud DevOps Engineer",
            "desired_role": "Cloud Backend Developer",
            "years_experience": 4.0,
            "education_level": "Bachelor",
            "education_details": "B.Tech in Computer Science, 2022",
            "summary": "Backend engineer experienced in Java, Python, Docker, Kubernetes, AWS, CI/CD, and MySQL.",
            "resume_lines": [
                "SNEHA REDDY",
                "Email: sneha@talentmatch.ai | Phone: +91-9000112233",
                "",
                "SUMMARY",
                "Backend and Cloud Engineer with 4 years of experience in Java, Python, MySQL, Docker, Kubernetes, AWS, CI/CD, Linux.",
                "",
                "EDUCATION",
                "B.Tech in Computer Science (2018 - 2022)",
            ],
        },
    ]

    candidate_profiles = []
    for idx, c_data in enumerate(candidates_seed):
        u = User(full_name=c_data["full_name"], email=c_data["email"], role="candidate", is_active=True)
        u.set_password("Candidate@123")
        db.session.add(u)
        db.session.flush()

        cp = CandidateProfile(
            user_id=u.id,
            phone=c_data["phone"],
            location=c_data["location"],
            headline=c_data["headline"],
            desired_role=c_data["desired_role"],
            years_experience=c_data["years_experience"],
            education_level=c_data["education_level"],
            education_details=c_data["education_details"],
            summary=c_data["summary"],
            portfolio_url=f"https://github.com/{c_data['full_name'].lower().replace(' ', '-')}",
        )
        db.session.add(cp)
        db.session.flush()
        candidate_profiles.append(cp)

        pdf_filename = f"{c_data['full_name'].lower().replace(' ', '_')}_resume.pdf"
        pdf_path = os.path.join(upload_folder, pdf_filename)
        create_pdf_from_text(pdf_path, f"{c_data['full_name']} - Resume", c_data["resume_lines"])

        parsed = parse_resume(pdf_path)
        res_row = Resume(
            candidate_id=cp.id,
            file_name=pdf_filename,
            file_path=pdf_path,
            raw_text=parsed["raw_text"],
            extracted_email=parsed["extracted_email"] or c_data["email"],
            extracted_phone=parsed["extracted_phone"] or c_data["phone"],
            extracted_education=parsed["extracted_education"] or c_data["education_level"],
            extracted_experience_years=parsed["extracted_experience_years"] or c_data["years_experience"],
            extracted_skills_json=json.dumps(parsed["extracted_skills"]),
            is_verified=True,
        )
        db.session.add(res_row)
        db.session.flush()

        for s_name in parsed["extracted_skills"]:
            norm = normalize_skill_name(s_name)
            sk = Skill.query.filter_by(normalized_name=norm.lower()).first()
            if sk:
                db.session.add(
                    CandidateSkill(
                        candidate_id=cp.id,
                        skill_id=sk.id,
                        proficiency="Advanced" if cp.years_experience >= 3 else "Intermediate",
                        years_used=min(cp.years_experience, 4.0),
                        source="resume_extracted",
                    )
                )

    db.session.commit()

    # 5. Seed Jobs
    jobs_seed = [
        {
            "recruiter_id": rec1.id,
            "title": "AI / ML Backend Engineer (Python & NLP)",
            "department": "Applied AI",
            "location": "Bengaluru, India",
            "job_type": "Full-time",
            "min_experience_years": 2.0,
            "max_experience_years": 6.0,
            "required_education": "Bachelor",
            "salary_range": "14 - 22 LPA",
            "is_active": True,
            "expires_at": datetime.utcnow() + timedelta(days=45),
            "description": "Design and scale NLP resume parsing, TF-IDF cosine similarity ranking, and Scikit-learn matching pipelines integrated with Flask REST APIs and MySQL databases.",
            "qualifications": "Bachelor or Master in Computer Science, strong proficiency in Python, Flask, Scikit-learn, NLP, MySQL, SQLAlchemy, and Docker.",
            "skills": [("Python", True), ("Flask", True), ("Scikit-learn", True), ("NLP", True), ("MySQL", True), ("Machine Learning", True), ("Docker", False), ("SQLAlchemy", False)],
        },
        {
            "recruiter_id": rec1.id,
            "title": "Full-Stack React & Flask Developer",
            "department": "Platform Engineering",
            "location": "Hyderabad, India (Hybrid)",
            "job_type": "Full-time",
            "min_experience_years": 2.0,
            "max_experience_years": 5.0,
            "required_education": "Bachelor",
            "salary_range": "12 - 18 LPA",
            "is_active": True,
            "expires_at": datetime.utcnow() + timedelta(days=30),
            "description": "Build responsive role-based web portals in React and Tailwind CSS backed by secure Python Flask REST APIs, JWT authentication, and relational MySQL storage.",
            "qualifications": "Strong experience with React, JavaScript, Tailwind CSS, Python, Flask, REST API, MySQL, and Git.",
            "skills": [("React", True), ("JavaScript", True), ("Tailwind CSS", True), ("Python", True), ("Flask", True), ("MySQL", True), ("REST API", True), ("JWT Security", False)],
        },
        {
            "recruiter_id": rec2.id,
            "title": "Senior Data Scientist - Deep Learning",
            "department": "AI Research",
            "location": "Bengaluru, India",
            "job_type": "Full-time",
            "min_experience_years": 4.0,
            "max_experience_years": 8.0,
            "required_education": "Master",
            "salary_range": "24 - 36 LPA",
            "is_active": True,
            "expires_at": datetime.utcnow() + timedelta(days=60),
            "description": "Lead end-to-end deep learning and fraud detection models using PyTorch, TensorFlow, Scikit-learn, Pandas, and deploy production inference workloads on Kubernetes and AWS.",
            "qualifications": "Master degree or PhD in AI/CS with 4+ years experience in Deep Learning, PyTorch, TensorFlow, NLP, and cloud orchestration.",
            "skills": [("Python", True), ("Machine Learning", True), ("Deep Learning", True), ("PyTorch", True), ("TensorFlow", False), ("NLP", True), ("AWS", True), ("Kubernetes", False)],
        },
        {
            "recruiter_id": rec2.id,
            "title": "Frontend UI/UX Engineer (React & TypeScript)",
            "department": "Product Design",
            "location": "Remote",
            "job_type": "Full-time",
            "min_experience_years": 1.0,
            "max_experience_years": 4.0,
            "required_education": "Bachelor",
            "salary_range": "10 - 15 LPA",
            "is_active": True,
            "expires_at": datetime.utcnow() + timedelta(days=25),
            "description": "Create accessible, modern SaaS analytics dashboards using React, TypeScript, Tailwind CSS, and Recharts data visualizations.",
            "qualifications": "1+ years building SPA interfaces with React, TypeScript, JavaScript, HTML/CSS, and REST APIs.",
            "skills": [("React", True), ("TypeScript", True), ("JavaScript", True), ("Tailwind CSS", True), ("HTML/CSS", True), ("Data Visualization", False)],
        },
        {
            "recruiter_id": rec1.id,
            "title": "Cloud & DevOps Reliability Engineer",
            "department": "Infrastructure",
            "location": "Pune, India",
            "job_type": "Full-time",
            "min_experience_years": 3.0,
            "max_experience_years": 7.0,
            "required_education": "Bachelor",
            "salary_range": "15 - 23 LPA",
            "is_active": True,
            "expires_at": datetime.utcnow() + timedelta(days=40),
            "description": "Automate CI/CD pipelines, manage Docker and Kubernetes clusters on AWS, and harden Linux production workloads with monitoring.",
            "qualifications": "Bachelor in Engineering, 3+ years with Docker, Kubernetes, AWS, CI/CD, Linux, and Python scripting.",
            "skills": [("Docker", True), ("Kubernetes", True), ("AWS", True), ("CI/CD", True), ("Linux", True), ("Python", False), ("Git", True)],
        },
        {
            "recruiter_id": rec2.id,
            "title": "Legacy Systems PHP Intern (Expired Sample)",
            "department": "Maintenance",
            "location": "On-site",
            "job_type": "Internship",
            "min_experience_years": 0.0,
            "max_experience_years": 1.0,
            "required_education": "Bachelor",
            "salary_range": "3 LPA",
            "is_active": False,
            "expires_at": datetime.utcnow() - timedelta(days=5),
            "description": "Archived expired job posting used to verify that AI job recommendations strictly exclude inactive/expired jobs.",
            "qualifications": "SQL basics.",
            "skills": [("SQL", True)],
        },
    ]

    jobs_objs = []
    for jdata in jobs_seed:
        job = Job(
            recruiter_id=jdata["recruiter_id"],
            title=jdata["title"],
            department=jdata["department"],
            location=jdata["location"],
            job_type=jdata["job_type"],
            min_experience_years=jdata["min_experience_years"],
            max_experience_years=jdata["max_experience_years"],
            required_education=jdata["required_education"],
            salary_range=jdata["salary_range"],
            is_active=jdata["is_active"],
            expires_at=jdata["expires_at"],
            description=jdata["description"],
            qualifications=jdata["qualifications"],
        )
        db.session.add(job)
        db.session.flush()
        jobs_objs.append(job)

        for skill_name, is_mand in jdata["skills"]:
            sk = Skill.query.filter_by(normalized_name=normalize_skill_name(skill_name).lower()).first()
            if sk:
                db.session.add(JobSkill(job_id=job.id, skill_id=sk.id, is_mandatory=is_mand, weight=1.0))

    db.session.commit()

    # 6. Seed Applications & MatchingResults & Interviews
    # Candidate 0 (Aarav) applies to Job 0 (AI/ML Backend) & Job 1 (Full-Stack)
    # Candidate 1 (Priya) applies to Job 0 & Job 2 (Senior Data Scientist)
    # Candidate 2 (Rohan) applies to Job 1 & Job 3 (Frontend)
    # Candidate 3 (Sneha) applies to Job 4 (DevOps)
    app_pairs = [
        (jobs_objs[0], candidate_profiles[0], "shortlisted", "Strong match in Flask, NLP, TF-IDF, and MySQL."),
        (jobs_objs[1], candidate_profiles[0], "interview_scheduled", "Great full-stack React + Flask portfolio."),
        (jobs_objs[0], candidate_profiles[1], "under_review", "Solid ML depth; reviewing backend Flask familiarity."),
        (jobs_objs[2], candidate_profiles[1], "shortlisted", "Exact Master's AI + PyTorch + AWS profile."),
        (jobs_objs[1], candidate_profiles[2], "applied", "Frontend skills match well; Python/Flask gap noted."),
        (jobs_objs[3], candidate_profiles[2], "shortlisted", "Direct match for React & TypeScript UI role."),
        (jobs_objs[4], candidate_profiles[3], "interview_scheduled", "Strong Kubernetes, Docker, AWS, CI/CD track record."),
    ]

    for job, cand, status, note in app_pairs:
        res = cand.resumes.first()
        app_row = Application(
            job_id=job.id,
            candidate_id=cand.id,
            resume_id=res.id if res else None,
            status=status,
            cover_note=f"Excited to contribute as {job.title} based on my background in {cand.headline}.",
            recruiter_notes=note,
        )
        db.session.add(app_row)
        db.session.flush()
        compute_and_store_match(job, cand, application=app_row, commit=False)

        if status == "interview_scheduled":
            iv = InterviewRecord(
                application_id=app_row.id,
                recruiter_id=job.recruiter_id,
                candidate_id=cand.id,
                scheduled_at=datetime.utcnow() + timedelta(days=3, hours=2),
                interview_mode="Video Call",
                meeting_link=f"https://meet.jit.si/TalentMatchAI-Int-{app_row.id}-{uuid.uuid4().hex[:10]}",
                status="scheduled",
                feedback="Round 1 Technical + AI Architecture discussion.",
            )
            db.session.add(iv)

    # Also compute recommendation matches for all active jobs
    for cand in candidate_profiles:
        for job in jobs_objs[:5]:
            compute_and_store_match(job, cand, commit=False)

    # 7. Notifications & Activity Logs
    db.session.add(
        Notification(
            user_id=candidate_profiles[0].user_id,
            title="Interview Scheduled!",
            message="NovaTech AI Systems scheduled an interview for Full-Stack React & Flask Developer.",
            type="success",
            link="/candidate/applications",
        )
    )
    db.session.add(
        Notification(
            user_id=rec1_user.id,
            title="AI Candidate Rankings Ready",
            message="New applicants matched and ranked for AI / ML Backend Engineer (Python & NLP).",
            type="info",
            link="/recruiter/ranked-candidates",
        )
    )
    db.session.add(
        ActivityLog(
            user_id=admin.id,
            action="SYSTEM_SEEDED",
            entity_type="platform",
            details="Initialized MySQL tables, PyMuPDF sample PDF resumes, TF-IDF matching baseline, and seed accounts.",
        )
    )
    db.session.commit()
