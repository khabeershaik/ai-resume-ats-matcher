"""Pytest suite covering file validation, PDF parsing, API routes, and mocked Gemini calls."""

import io
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import (
    DecodedStreamObject,
    DictionaryObject,
    NameObject,
)
import pytest

from app.config import Settings
from app.llm_analyzer import ConfigurationError, analyze_resume_with_gemini
from app.main import app
from app.pdf_parser import extract_text_from_pdf
from app.schemas import AnalysisResponse, BulletRewrite

client = TestClient(app)


def _build_pdf_bytes(text: str | None = None) -> bytes:
    """Create an in-memory PDF file, optionally containing extractable Helvetica text."""
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)

    if text:
        font = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
        font_ref = writer._add_object(font)
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font_ref})}
        )

        safe_text = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream = DecodedStreamObject()
        stream.set_data(f"BT /F1 12 Tf 72 720 Td ({safe_text}) Tj ET".encode("latin-1"))
        stream_ref = writer._add_object(stream)
        page[NameObject("/Contents")] = stream_ref

    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def _sample_analysis_response() -> AnalysisResponse:
    """Return a deterministic AnalysisResponse fixture for mocked LLM tests."""
    return AnalysisResponse(
        overall_score=84,
        summary="Strong Python and FastAPI alignment with relevant backend API experience.",
        matched_skills=["Python", "FastAPI", "Pydantic", "Pytest", "REST APIs"],
        missing_skills=["Docker", "Kubernetes"],
        bullet_rewrites=[
            BulletRewrite(
                original="Built backend endpoints for internal tools.",
                improved="Architected high-throughput FastAPI REST endpoints validated with Pydantic schemas, reducing API error rates by [X%].",
                reason="Highlights FastAPI/Pydantic keywords from the job description and frames measurable impact.",
            )
        ],
        ats_tips=[
            "Include Docker experience or coursework explicitly in your Technical Skills section.",
            "Keep section headers standard (Experience, Skills, Education) for reliable ATS parsing.",
        ],
    )


def test_health_check_and_static_frontend() -> None:
    """Verify health endpoint and static index.html mount both respond with HTTP 200."""
    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    ui_res = client.get("/")
    assert ui_res.status_code == 200
    assert "ATS Resume Matcher" in ui_res.text


def test_rejects_invalid_file_type() -> None:
    """Reject non-PDF uploads with HTTP 400 and a clear JSON error message."""
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("resume.txt", b"Python developer resume", "text/plain")},
        data={"job_description": "Looking for a Python FastAPI engineer."},
    )
    assert response.status_code == 400
    assert "Invalid file type" in response.json()["detail"]


def test_rejects_pdf_extension_with_non_pdf_mime() -> None:
    """Reject files with .pdf extension when declared with an incompatible MIME type."""
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("resume.pdf", b"plain text pretending to be pdf", "text/plain")},
        data={"job_description": "Looking for a Python FastAPI engineer."},
    )
    assert response.status_code == 400
    assert "Invalid file type" in response.json()["detail"]


def test_rejects_oversized_pdf() -> None:
    """Reject PDFs larger than 5 MB with HTTP 413."""
    oversized_payload = b"%PDF-1.4\n" + b"0" * (5 * 1024 * 1024 + 1)
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("huge_resume.pdf", oversized_payload, "application/pdf")},
        data={"job_description": "Looking for a Python FastAPI engineer."},
    )
    assert response.status_code == 413
    assert "5 MB" in response.json()["detail"]


def test_rejects_empty_pdf_bytes() -> None:
    """Reject zero-byte PDF uploads with HTTP 422."""
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("empty.pdf", b"", "application/pdf")},
        data={"job_description": "Looking for a Python FastAPI engineer."},
    )
    assert response.status_code == 422
    assert "empty" in response.json()["detail"].lower()


def test_rejects_blank_scanned_pdf() -> None:
    """Reject a valid PDF whose pages contain no extractable text."""
    blank_pdf = _build_pdf_bytes(text=None)
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("scanned.pdf", blank_pdf, "application/pdf")},
        data={"job_description": "Looking for a Python FastAPI engineer."},
    )
    assert response.status_code == 422
    assert "readable text" in response.json()["detail"].lower()


def test_rejects_blank_job_description() -> None:
    """Reject whitespace-only job descriptions with HTTP 400."""
    valid_pdf = _build_pdf_bytes(
        "Senior Python Developer with FastAPI, Pydantic, REST APIs, and pytest experience."
    )
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("resume.pdf", valid_pdf, "application/pdf")},
        data={"job_description": "   \n  "},
    )
    assert response.status_code == 400
    assert "Job description" in response.json()["detail"]


def test_analyze_resume_success_mocked_llm(monkeypatch: pytest.MonkeyPatch) -> None:
    """Return structured AnalysisResponse JSON when PDF parsing and mocked LLM succeed."""
    expected = _sample_analysis_response()
    captured: dict[str, str] = {}

    def fake_analyze(resume_text: str, job_description: str, settings: Settings) -> AnalysisResponse:
        captured["resume_text"] = resume_text
        captured["job_description"] = job_description
        return expected

    monkeypatch.setattr("app.main.analyze_resume_with_gemini", fake_analyze)

    valid_pdf = _build_pdf_bytes(
        "Jane Doe - Backend Engineer specializing in Python, FastAPI, Pydantic, and Pytest."
    )
    response = client.post(
        "/api/analyze",
        files={"resume_file": ("jane_doe.pdf", valid_pdf, "application/pdf")},
        data={"job_description": "Hiring Backend Engineer with Python, FastAPI, Docker."},
    )

    assert response.status_code == 200
    body = response.json()
    assert body == expected.model_dump()
    assert "Jane Doe" in captured["resume_text"]
    assert "Docker" in captured["job_description"]


def test_pdf_parser_extracts_valid_text_and_rejects_corrupt() -> None:
    """Verify pdf_parser extracts text cleanly and raises ValueError on corrupt bytes."""
    valid_pdf = _build_pdf_bytes("Python FastAPI Backend Engineer with 5 years experience.")
    extracted = extract_text_from_pdf(valid_pdf)
    assert "Python FastAPI Backend Engineer" in extracted

    with pytest.raises(ValueError):
        extract_text_from_pdf(b"not-a-real-pdf-stream")


def test_llm_analyzer_invokes_google_genai_with_schema(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify llm_analyzer configures google.genai.Client with AnalysisResponse schema."""
    expected = _sample_analysis_response()
    mock_generate = MagicMock(return_value=SimpleNamespace(parsed=expected, text=None))
    mock_client_instance = SimpleNamespace(models=SimpleNamespace(generate_content=mock_generate))
    mock_client_cls = MagicMock(return_value=mock_client_instance)

    monkeypatch.setattr("app.llm_analyzer.genai.Client", mock_client_cls)

    settings = Settings(gemini_api_key="test-key", gemini_model="gemini-3.5-flash-lite")
    result = analyze_resume_with_gemini(
        resume_text="Experienced Python FastAPI developer.",
        job_description="Need Python FastAPI developer.",
        settings=settings,
    )

    assert result == expected
    mock_client_cls.assert_called_once_with(api_key="test-key")
    call_kwargs = mock_generate.call_args.kwargs
    assert call_kwargs["model"] == "gemini-3.5-flash-lite"
    assert call_kwargs["config"].response_mime_type == "application/json"
    assert call_kwargs["config"].response_schema is AnalysisResponse


def test_llm_analyzer_raises_without_api_key() -> None:
    """Raise ConfigurationError when GEMINI_API_KEY is missing."""
    settings = Settings(gemini_api_key="", gemini_model="gemini-3.5-flash-lite")
    with pytest.raises(ConfigurationError):
        analyze_resume_with_gemini(
            resume_text="Some resume text",
            job_description="Some job description",
            settings=settings,
        )
