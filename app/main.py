"""FastAPI application entrypoint, API routes, error handlers, and static UI mount."""

import logging
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.llm_analyzer import (
    ConfigurationError,
    LLMAnalysisError,
    analyze_resume_with_gemini,
)
from app.pdf_parser import extract_text_from_pdf
from app.schemas import AnalysisResponse

logger = logging.getLogger(__name__)

ALLOWED_PDF_CONTENT_TYPES: frozenset[str] = frozenset(
    {
        "application/pdf",
        "application/x-pdf",
        "application/octet-stream",
        "",
    }
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"

app = FastAPI(
    title="AI Resume & Job Description ATS Matcher",
    description=(
        "Upload a PDF resume and paste a target job description to receive a structured "
        "ATS compatibility score, skill gap analysis, bullet rewrites, and optimization tips."
    ),
    version="1.0.0",
)


@app.exception_handler(ConfigurationError)
async def configuration_error_handler(
    _request: Request, exc: ConfigurationError
) -> JSONResponse:
    """Return HTTP 500 JSON response when required service configuration is missing."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": str(exc)},
    )


@app.exception_handler(LLMAnalysisError)
async def llm_analysis_error_handler(
    _request: Request, exc: LLMAnalysisError
) -> JSONResponse:
    """Return HTTP 502 JSON response when the upstream AI service fails."""
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"detail": str(exc)},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return a clean JSON error message for missing or malformed form fields."""
    errors = exc.errors()
    if errors:
        first = errors[0]
        field = " -> ".join(str(part) for part in first.get("loc", []))
        msg = first.get("msg", "Invalid request input.")
        detail = f"{field}: {msg}" if field else msg
    else:
        detail = "Invalid request payload."
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": detail},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(
    _request: Request, exc: Exception
) -> JSONResponse:
    """Catch-all handler preventing internal stack traces from leaking to clients."""
    logger.exception("Unhandled exception while processing request: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/api/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Lightweight health check endpoint for monitoring and readiness probes."""
    settings = get_settings()
    return {
        "status": "ok",
        "model": settings.gemini_model,
    }


@app.post(
    "/api/analyze",
    response_model=AnalysisResponse,
    tags=["ATS Analysis"],
    responses={
        400: {"description": "Invalid file type or missing job description."},
        413: {"description": "Uploaded PDF exceeds the 5 MB file size limit."},
        422: {"description": "Empty, corrupted, encrypted, or scanned image-only PDF."},
        500: {"description": "Server configuration or unexpected internal error."},
        502: {"description": "Upstream Gemini AI service failure."},
    },
)
async def analyze_resume(
    resume_file: Annotated[
        UploadFile,
        File(description="Candidate resume uploaded as a PDF file (max 5 MB)."),
    ],
    job_description: Annotated[
        str,
        Form(description="Target job description text to match against the resume."),
    ],
) -> AnalysisResponse:
    """Analyze an uploaded PDF resume against a job description using Gemini."""
    settings = get_settings()

    filename = (resume_file.filename or "").strip()
    content_type = (resume_file.content_type or "").split(";")[0].strip().lower()

    if not filename.lower().endswith(".pdf") or content_type not in ALLOWED_PDF_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only PDF (.pdf) files are accepted.",
        )

    cleaned_jd = job_description.strip()
    if not cleaned_jd:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Job description cannot be empty.",
        )

    # Read at most max_upload_size_bytes + 1 so oversized payloads are rejected early.
    file_bytes = await resume_file.read(settings.max_upload_size_bytes + 1)
    await resume_file.close()

    if len(file_bytes) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File too large. Maximum allowed PDF size is 5 MB.",
        )

    try:
        resume_text = await run_in_threadpool(extract_text_from_pdf, file_bytes)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    return await run_in_threadpool(
        analyze_resume_with_gemini,
        resume_text,
        cleaned_jd,
        settings,
    )


# Mount the static single-page frontend AFTER all /api/* routes so API paths take precedence.
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
