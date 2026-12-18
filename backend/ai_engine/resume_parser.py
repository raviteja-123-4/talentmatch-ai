"""
NLP-based PDF Resume Parsing Engine using PyMuPDF (fitz) and regular expressions.
Strictly ignores personal protected attributes (age, gender, religion, caste, photo).
"""

import re
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

try:
    import pymupdf as fitz  # PyMuPDF >= 1.24
except ImportError:
    import fitz  # Fallback for older PyMuPDF releases

from .skills_dict import SKILL_TAXONOMY, normalize_skill_name

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
PHONE_REGEX = re.compile(
    r"(?:\+?\d{1,3}[\s\-.]?)?(?:\(?\d{3,5}\)?[\s\-.]?)?\d{3,5}[\s\-.]?\d{4,5}"
)

# Careful case-aware / boundary-safe patterns so common words ("me", "be", "ms") do NOT false-match degrees
EDUCATION_PATTERNS: List[Tuple[str, List[Tuple[str, int]]]] = [
    ("PhD", [
        (r"\bph\.?d\.?\b", re.IGNORECASE),
        (r"\bdoctorate\b", re.IGNORECASE),
        (r"\bdoctor of philosophy\b", re.IGNORECASE),
    ]),
    ("Master", [
        (r"\bm\.?\s?tech\b", re.IGNORECASE),
        (r"\bM\.?\s?E\.?\b", 0),  # Case-sensitive to avoid matching lowercase word "me"
        (r"\bM\.?\s?S\.?\b", 0),  # Case-sensitive to avoid matching "ms"
        (r"\bm\.?\s?sc\.?\b", re.IGNORECASE),
        (r"\bmca\b", re.IGNORECASE),
        (r"\bmba\b", re.IGNORECASE),
        (r"\bmaster(?:'s)?(?:\s+of\s+(?:technology|science|engineering|computer\s+applications|business))?\b", re.IGNORECASE),
        (r"\bpost\s?graduate\b", re.IGNORECASE),
    ]),
    ("Bachelor", [
        (r"\bb\.?\s?tech\b", re.IGNORECASE),
        (r"\bB\.?\s?E\.?\b", 0),  # Case-sensitive to avoid matching lowercase word "be"
        (r"\bB\.?\s?S\.?\b", 0),
        (r"\bb\.?\s?sc\.?\b", re.IGNORECASE),
        (r"\bbca\b", re.IGNORECASE),
        (r"\bb\.?\s?eng\.?\b", re.IGNORECASE),
        (r"\bB\.?\s?A\.?\b", 0),
        (r"\bbachelor(?:'s)?(?:\s+of\s+(?:technology|science|engineering|computer\s+applications|arts))?\b", re.IGNORECASE),
        (r"\bundergraduate\b", re.IGNORECASE),
    ]),
    ("Diploma", [
        (r"\bdiploma\b", re.IGNORECASE),
        (r"\bpolytechnic\b", re.IGNORECASE),
        (r"\bassociate degree\b", re.IGNORECASE),
    ]),
]

EXPERIENCE_YEAR_PATTERNS = [
    re.compile(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:professional\s+|work\s+|industry\s+|relevant\s+)?experience", re.IGNORECASE),
    re.compile(r"experience\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)", re.IGNORECASE),
    re.compile(r"(\d+(?:\.\d+)?)\s*\+\s*(?:years?|yrs?)", re.IGNORECASE),
]

EXPERIENCE_MONTH_PATTERN = re.compile(
    r"(\d+)\s*\+?\s*months?\s+(?:of\s+)?(?:professional\s+|work\s+|internship\s+|relevant\s+)?experience",
    re.IGNORECASE,
)

MONTH_MAP = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6,
    "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

MONTH_YEAR_RANGE_REGEX = re.compile(
    r"\b(?:(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+)?(20\d{2}|19\d{2})\s*(?:[-–—]+|\bto\b)\s*(?:(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+)?(20\d{2}|19\d{2}|present|current|now)\b",
    re.IGNORECASE,
)


def extract_text_from_pdf(file_path: str) -> str:
    """Extract readable plain text from all pages of a PDF resume using PyMuPDF."""
    doc = fitz.open(file_path)
    pages_text = []
    try:
        for page in doc:
            pages_text.append(page.get_text("text", sort=True))
    finally:
        doc.close()
    return "\n".join(pages_text).strip()


def extract_email(text: str) -> Optional[str]:
    if not text:
        return None
    matches = EMAIL_REGEX.findall(text)
    return matches[0] if matches else None


def extract_phone(text: str) -> Optional[str]:
    if not text:
        return None
    for match in PHONE_REGEX.finditer(text):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 10 <= len(digits) <= 13:
            return candidate
    return None


def extract_skills(text: str, extra_skill_names: Optional[List[str]] = None) -> List[str]:
    """Identify technical skills using configurable skill dictionary with boundary matching."""
    if not text:
        return []

    lower_text = text.lower()
    found_skills = []
    seen = set()

    for skill_meta in SKILL_TAXONOMY:
        canon = skill_meta["name"]
        aliases = [canon] + skill_meta.get("aliases", [])
        for alias in aliases:
            escaped = re.escape(alias.lower())
            pattern = rf"(?<![a-z0-9_]){escaped}(?![a-z0-9_])"
            if re.search(pattern, lower_text):
                if canon.lower() not in seen:
                    found_skills.append(canon)
                    seen.add(canon.lower())
                break

    if extra_skill_names:
        for raw_skill in extra_skill_names:
            canon = normalize_skill_name(raw_skill)
            if not canon or canon.lower() in seen:
                continue
            pattern = rf"(?<![a-z0-9_]){re.escape(raw_skill.lower())}(?![a-z0-9_])"
            if re.search(pattern, lower_text):
                found_skills.append(canon)
                seen.add(canon.lower())

    return found_skills


def extract_education(text: str) -> Optional[str]:
    """Extract highest detected academic qualification without false positives on common words."""
    if not text:
        return None
    for degree_level, patterns in EDUCATION_PATTERNS:
        for pat, flags in patterns:
            if re.search(pat, text, flags):
                for line in text.splitlines():
                    if re.search(pat, line, flags):
                        cleaned_line = line.strip()
                        if len(cleaned_line) <= 120:
                            return f"{degree_level} ({cleaned_line})"
                return degree_level
    return None


def _merge_intervals(intervals: List[Tuple[int, int]]) -> int:
    """Merge overlapping (start_month_index, end_month_index) spans and return total unique months."""
    if not intervals:
        return 0
    sorted_iv = sorted(intervals, key=lambda x: (x[0], x[1]))
    merged = [sorted_iv[0]]
    for start, end in sorted_iv[1:]:
        prev_start, prev_end = merged[-1]
        if start <= prev_end:
            merged[-1] = (prev_start, max(prev_end, end))
        else:
            merged.append((start, end))
    return sum(max(0, e - s) for s, e in merged)


def extract_experience_years(text: str) -> float:
    """
    Estimate years of professional experience from explicit phrases (years or months)
    or merged non-overlapping employment date ranges.
    """
    if not text:
        return 0.0

    explicit_years = []
    for pat in EXPERIENCE_YEAR_PATTERNS:
        for match in pat.finditer(text):
            try:
                val = float(match.group(1))
                if 0.0 <= val <= 45.0:
                    explicit_years.append(val)
            except ValueError:
                pass

    for match in EXPERIENCE_MONTH_PATTERN.finditer(text):
        try:
            months = int(match.group(1))
            if 1 <= months <= 240:
                explicit_years.append(round(months / 12.0, 1))
        except ValueError:
            pass

    if explicit_years:
        return round(max(explicit_years), 1)

    now = datetime.now(timezone.utc)
    cur_yr, cur_mo = now.year, now.month
    intervals: List[Tuple[int, int]] = []

    for line in text.splitlines():
        lower_line = line.lower()
        if any(
            edu_kw in lower_line
            for edu_kw in [
                "b.tech", "b.e", "bachelor", "master", "m.tech", "m.sc", "mca",
                "university", "college", "school", "high school", "education"
            ]
        ):
            continue

        for m in MONTH_YEAR_RANGE_REGEX.finditer(line):
            start_mo_str, start_yr_str, end_mo_str, end_yr_str = m.groups()
            start_yr = int(start_yr_str)
            start_mo = MONTH_MAP.get(start_mo_str.lower(), 1) if start_mo_str else 1

            end_raw = end_yr_str.lower()
            if end_raw in {"present", "current", "now"}:
                end_yr, end_mo = cur_yr, cur_mo
            else:
                end_yr = int(end_raw)
                end_mo = MONTH_MAP.get(end_mo_str.lower(), 12 if not start_mo_str else start_mo) if end_mo_str else (12 if end_yr < cur_yr else cur_mo)

            if 1990 <= start_yr <= end_yr <= cur_yr + 1:
                s_idx = start_yr * 12 + start_mo
                e_idx = end_yr * 12 + end_mo
                if e_idx >= s_idx:
                    intervals.append((s_idx, e_idx))

    if intervals:
        total_months = _merge_intervals(intervals)
        return round(min(total_months / 12.0, 40.0), 1)

    return 0.0


def parse_resume(file_path: str, extra_skill_names: Optional[List[str]] = None) -> Dict:
    """End-to-end PDF resume extraction pipeline."""
    raw_text = extract_text_from_pdf(file_path)
    return {
        "raw_text": raw_text,
        "extracted_email": extract_email(raw_text),
        "extracted_phone": extract_phone(raw_text),
        "extracted_education": extract_education(raw_text),
        "extracted_experience_years": extract_experience_years(raw_text),
        "extracted_skills": extract_skills(raw_text, extra_skill_names=extra_skill_names),
    }


def create_pdf_from_text(file_path: str, title: str, lines: List[str]) -> str:
    """Generate a real formatted PDF resume file on disk using PyMuPDF."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4 size
    y = 50
    page.insert_text((50, y), title, fontsize=16, fontname="helv", color=(0.1, 0.2, 0.45))
    y += 28
    for line in lines:
        if y > 790:
            page = doc.new_page(width=595, height=842)
            y = 50
        words = line.split(" ")
        current = ""
        for word in words:
            if len(current) + len(word) + 1 > 85:
                page.insert_text((50, y), current, fontsize=10.5, fontname="helv", color=(0.15, 0.15, 0.15))
                y += 16
                current = word
            else:
                current = f"{current} {word}".strip()
        if current:
            page.insert_text((50, y), current, fontsize=10.5, fontname="helv", color=(0.15, 0.15, 0.15))
            y += 17
        elif line == "":
            y += 8
    doc.save(file_path)
    doc.close()
    return file_path
