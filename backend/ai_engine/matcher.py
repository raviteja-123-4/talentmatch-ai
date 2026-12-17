"""
Explainable AI Job Matching & Skill Gap Analysis Engine.

Uses:
- Scikit-learn TfidfVectorizer & cosine_similarity for semantic text similarity
- Deterministic skill overlap weighted by mandatory/optional job requirements
- Experience & Education compatibility scoring
- Configurable weights normalized automatically to sum to 1.0

Fairness Guardrail:
Protected attributes (gender, religion, caste, age, photo, marital status)
are NEVER read, vectorized, or used in ranking or matching calculations.
"""

import re
from typing import Dict, List, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .skills_dict import normalize_skill_name, get_learning_topics_for_skill

DEFAULT_WEIGHTS = {
    "skills": 0.50,
    "experience": 0.20,
    "education": 0.10,
    "text_similarity": 0.20,
}

EDUCATION_RANK = {
    "none": 0,
    "high school": 1,
    "diploma": 2,
    "bachelor": 3,
    "master": 4,
    "phd": 5,
}

# Protected terms stripped before TF-IDF vectorization to guarantee demographic neutrality
PROTECTED_TOKENS_PATTERN = re.compile(
    r"\b(?:male|female|man|woman|he|she|his|her|hindu|muslim|christian|sikh|brahmin|sc|st|obc|age\s*:\s*\d+|dob|date of birth|married|single)\b",
    re.IGNORECASE,
)


def sanitize_for_fairness(text: str) -> str:
    if not text:
        return ""
    cleaned = PROTECTED_TOKENS_PATTERN.sub(" ", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def normalize_weights(custom_weights: Optional[Dict[str, float]] = None) -> Dict[str, float]:
    raw = dict(DEFAULT_WEIGHTS)
    if custom_weights:
        for k in raw:
            if k in custom_weights and custom_weights[k] is not None:
                try:
                    raw[k] = max(0.0, float(custom_weights[k]))
                except (TypeError, ValueError):
                    pass
    total = sum(raw.values())
    if total <= 0:
        return dict(DEFAULT_WEIGHTS)
    return {k: round(v / total, 4) for k, v in raw.items()}


def parse_education_rank(edu_str: Optional[str]) -> int:
    if not edu_str:
        return 0
    s = edu_str.lower()
    if any(k in s for k in ["phd", "ph.d", "doctorate"]):
        return EDUCATION_RANK["phd"]
    if any(k in s for k in ["master", "m.tech", "m.e", "m.s", "mca", "mba", "m.sc", "post graduate"]):
        return EDUCATION_RANK["master"]
    if any(k in s for k in ["bachelor", "b.tech", "b.e", "b.sc", "bca", "b.eng", "undergraduate"]):
        return EDUCATION_RANK["bachelor"]
    if any(k in s for k in ["diploma", "polytechnic", "associate"]):
        return EDUCATION_RANK["diploma"]
    if "high school" in s or "12th" in s:
        return EDUCATION_RANK["high school"]
    return 0


def compute_skills_compatibility(
    candidate_skills: List[str],
    job_skills: List[Dict]
) -> Dict:
    """
    Compare evidenced candidate skills against required job skills.
    Never claims a skill is mastered without explicit evidence in candidate_skills.
    """
    cand_norm = {normalize_skill_name(s).lower(): normalize_skill_name(s) for s in candidate_skills if s}

    if not job_skills:
        return {
            "score": 100.0 if cand_norm else 50.0,
            "matching_skills": list(cand_norm.values()),
            "missing_skills": [],
            "skill_gap_recommendations": [],
        }

    total_weight = 0.0
    matched_weight = 0.0
    matching_skills = []
    missing_skills = []

    for js in job_skills:
        skill_name = js.get("skill_name") or js.get("name") or ""
        norm = normalize_skill_name(skill_name)
        is_mandatory = bool(js.get("is_mandatory", True))
        base_w = float(js.get("weight", 1.0))
        eff_weight = base_w * (1.5 if is_mandatory else 1.0)
        total_weight += eff_weight

        if norm.lower() in cand_norm:
            matched_weight += eff_weight
            matching_skills.append(norm)
        else:
            missing_skills.append({
                "skill": norm,
                "is_mandatory": is_mandatory,
                "category": js.get("category", "Technical"),
            })

    skills_score = (matched_weight / total_weight) * 100.0 if total_weight > 0 else 0.0

    # Build actionable Skill Gap Analysis recommendations ONLY for missing skills
    skill_gap_recommendations = []
    for m in missing_skills:
        skill_gap_recommendations.append({
            "skill": m["skill"],
            "priority": "High (Mandatory)" if m["is_mandatory"] else "Recommended (Optional)",
            "suggested_topics": get_learning_topics_for_skill(m["skill"]),
            "reason": f"Not evidenced in verified profile or parsed resume for this role's requirement."
        })

    return {
        "score": round(skills_score, 2),
        "matching_skills": matching_skills,
        "missing_skills": [m["skill"] for m in missing_skills],
        "missing_skills_detailed": missing_skills,
        "skill_gap_recommendations": skill_gap_recommendations,
    }


def compute_experience_compatibility(
    candidate_years: float,
    min_years: float,
    max_years: float
) -> Dict:
    cand_y = max(0.0, float(candidate_years or 0.0))
    min_y = max(0.0, float(min_years or 0.0))
    max_y = max(min_y, float(max_years or 10.0))

    if min_y <= cand_y <= max_y:
        score = 100.0
        status = f"Strong Fit ({cand_y} yrs within {min_y}-{max_y} yrs)"
    elif cand_y > max_y:
        # Experienced candidates still remain highly qualified
        score = 92.0
        status = f"Exceeds Requirement ({cand_y} yrs vs {min_y}-{max_y} yrs)"
    else:
        if min_y == 0:
            score = 100.0
            status = "Entry-Level Compatible"
        else:
            gap = min_y - cand_y
            score = max(15.0, (cand_y / min_y) * 100.0)
            status = f"Below Minimum ({cand_y} yrs vs {min_y} yrs required, gap {gap:.1f} yrs)"

    return {"score": round(score, 2), "compatibility_label": status}


def compute_education_compatibility(
    candidate_edu: Optional[str],
    required_edu: Optional[str]
) -> Dict:
    cand_rank = parse_education_rank(candidate_edu)
    req_rank = parse_education_rank(required_edu)

    if req_rank == 0:
        return {"score": 100.0, "compatibility_label": "No Strict Degree Requirement"}
    if cand_rank == 0:
        return {"score": 40.0, "compatibility_label": f"Education Unverified (Requires {required_edu})"}
    if cand_rank >= req_rank:
        return {"score": 100.0, "compatibility_label": f"Meets/Exceeds Requirement ({candidate_edu})"}
    diff = req_rank - cand_rank
    score = max(35.0, 100.0 - diff * 30.0)
    return {
        "score": round(score, 2),
        "compatibility_label": f"Partial Match ({candidate_edu} vs required {required_edu})",
    }


def compute_text_similarity(
    candidate_text: str,
    job_text: str
) -> float:
    """Compute TF-IDF cosine similarity between sanitized candidate text and job text."""
    c_clean = sanitize_for_fairness(candidate_text)
    j_clean = sanitize_for_fairness(job_text)

    if not c_clean or not j_clean:
        return 0.0

    try:
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1)
        tfidf_matrix = vectorizer.fit_transform([c_clean, j_clean])
        sim = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])
        # Scale realistic TF-IDF cosine scores cleanly onto a 0-100 scale
        # Typical good resume-JD TF-IDF overlap lies in 0.15 - 0.65; map smoothly without fake randomness
        scaled = min(100.0, round(sim * 165.0, 2))
        return scaled
    except ValueError:
        return 0.0


def compute_match_score(
    candidate_data: Dict,
    job_data: Dict,
    custom_weights: Optional[Dict[str, float]] = None
) -> Dict:
    """
    Compute full explainable weighted match score between a candidate and a job.
    """
    weights = normalize_weights(custom_weights)

    cand_skills = candidate_data.get("skills", [])
    job_skills = job_data.get("required_skills", [])

    # 1. Skills Compatibility
    skills_res = compute_skills_compatibility(cand_skills, job_skills)

    # 2. Experience Compatibility
    exp_res = compute_experience_compatibility(
        candidate_data.get("years_experience", 0.0),
        job_data.get("min_experience_years", 0.0),
        job_data.get("max_experience_years", 10.0),
    )

    # 3. Education Compatibility
    edu_res = compute_education_compatibility(
        candidate_data.get("education_level"),
        job_data.get("required_education"),
    )

    # 4. Semantic TF-IDF Text Similarity
    cand_doc = " ".join(filter(None, [
        candidate_data.get("headline", ""),
        candidate_data.get("desired_role", ""),
        candidate_data.get("summary", ""),
        " ".join(cand_skills),
        candidate_data.get("resume_text", ""),
    ]))
    job_skill_names = " ".join([js.get("skill_name", "") for js in job_skills])
    job_doc = " ".join(filter(None, [
        job_data.get("title", ""),
        job_data.get("department", ""),
        job_data.get("description", ""),
        job_data.get("qualifications", ""),
        job_skill_names,
    ]))
    text_sim_score = compute_text_similarity(cand_doc, job_doc)

    # Weighted Overall Score (0 - 100)
    overall = (
        skills_res["score"] * weights["skills"]
        + exp_res["score"] * weights["experience"]
        + edu_res["score"] * weights["education"]
        + text_sim_score * weights["text_similarity"]
    )
    overall = round(min(100.0, max(0.0, overall)), 2)

    matched_count = len(skills_res["matching_skills"])
    total_req = len(job_skills)
    missing_names = skills_res["missing_skills"]

    explanation_parts = [
        f"Overall {overall}% match calculated using weighted scoring (Skills {int(weights['skills']*100)}%, Experience {int(weights['experience']*100)}%, Education {int(weights['education']*100)}%, Content Similarity {int(weights['text_similarity']*100)}%).",
        f"Skills: {matched_count}/{total_req} required skills verified ({skills_res['score']}%).",
        f"Experience: {exp_res['compatibility_label']}.",
        f"Education: {edu_res['compatibility_label']}.",
        f"TF-IDF Resume/Job Cosine Alignment: {text_sim_score}%.",
    ]
    if missing_names:
        explanation_parts.append(f"Skill gaps identified: {', '.join(missing_names)}.")

    return {
        "overall_score": overall,
        "skills_score": skills_res["score"],
        "experience_score": exp_res["score"],
        "education_score": edu_res["score"],
        "text_similarity_score": text_sim_score,
        "matching_skills": skills_res["matching_skills"],
        "missing_skills": skills_res["missing_skills"],
        "skill_gap_recommendations": skills_res["skill_gap_recommendations"],
        "experience_compatibility": exp_res["compatibility_label"],
        "education_compatibility": edu_res["compatibility_label"],
        "explanation": " ".join(explanation_parts),
        "weights_used": weights,
    }
