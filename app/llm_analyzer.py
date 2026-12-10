"""Gemini-powered ATS resume evaluator using structured JSON outputs."""

import logging

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.config import Settings, get_settings
from app.schemas import AnalysisResponse

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """You are an expert Technical Recruiter and Applicant Tracking System (ATS) specialist.
Evaluate a candidate's resume text against a target job description objectively and constructively.

Rules for your evaluation:
1. Score strictly based on demonstrated skills, relevant experience, domain alignment, and keyword coverage (0-100).
2. Identify concrete `matched_skills` present in both the resume and job description.
3. Identify important `missing_skills` requested in the job description that are missing or unsubstantiated in the resume.
4. Provide 3-5 high-impact `bullet_rewrites` using real bullet points or statements from the resume. Do not fabricate metrics; use realistic placeholders like [X%] or [N] only if needed to indicate where the candidate should add numbers, or strengthen phrasing with measurable framing.
5. Provide 3-6 specific, actionable `ats_tips` covering keyword placement, section clarity, and ATS parsing best practices.
6. Keep `summary` concise (2-4 sentences) and grounded strictly in the provided texts."""


class ConfigurationError(RuntimeError):
    """Raised when required LLM configuration (such as GEMINI_API_KEY) is missing."""


class LLMAnalysisError(RuntimeError):
    """Raised when the Gemini API request fails or returns an invalid structured payload."""


def analyze_resume_with_gemini(
    resume_text: str,
    job_description: str,
    settings: Settings | None = None,
) -> AnalysisResponse:
    """Evaluate resume text against a job description using the Gemini API.

    Args:
        resume_text: Plain-text content extracted from the candidate's PDF resume.
        job_description: Target job description text provided by the user.
        settings: Optional runtime settings override (defaults to `get_settings()`).

    Returns:
        Validated `AnalysisResponse` containing score, skills, rewrites, and ATS tips.

    Raises:
        ConfigurationError: If `GEMINI_API_KEY` is not configured.
        LLMAnalysisError: If the Gemini API call fails or returns unparseable output.
    """
    active_settings = settings or get_settings()
    if not active_settings.gemini_api_key:
        raise ConfigurationError(
            "GEMINI_API_KEY is not configured. Set it in your environment or .env file."
        )

    prompt = _build_analysis_prompt(resume_text=resume_text, job_description=job_description)

    try:
        client = genai.Client(api_key=active_settings.gemini_api_key)
        response = client.models.generate_content(
            model=active_settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=AnalysisResponse,
                temperature=0.2,
            ),
        )
    except genai_errors.APIError as exc:
        logger.exception("Gemini API returned an error during ATS analysis.")
        raise LLMAnalysisError(f"Gemini API error: {exc.message or str(exc)}") from exc
    except Exception as exc:
        logger.exception("Unexpected error calling Gemini API.")
        raise LLMAnalysisError("Failed to communicate with the AI analysis service.") from exc

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, AnalysisResponse):
        return parsed

    raw_text = getattr(response, "text", None)
    if not raw_text:
        raise LLMAnalysisError("The AI model returned an empty response.")

    try:
        return AnalysisResponse.model_validate_json(raw_text)
    except ValidationError as exc:
        logger.exception("Failed to validate Gemini JSON response against AnalysisResponse.")
        raise LLMAnalysisError("The AI model returned an invalid response structure.") from exc


def _build_analysis_prompt(resume_text: str, job_description: str) -> str:
    """Construct the structured user prompt separating resume and JD inputs."""
    return (
        "Analyze the following candidate resume against the target job description.\n\n"
        "=== TARGET JOB DESCRIPTION ===\n"
        f"{job_description.strip()}\n\n"
        "=== CANDIDATE RESUME ===\n"
        f"{resume_text.strip()}\n"
    )
