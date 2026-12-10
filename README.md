# AI Resume & Job Description ATS Matcher

A production-clean, full-stack web application that evaluates a candidate's PDF resume against a target job description using **FastAPI**, **Pydantic**, **pypdf**, and the official **Google GenAI SDK (`google-genai`)** with structured JSON outputs, paired with a responsive dark/light SaaS dashboard built with **HTML**, **Tailwind CSS (CDN)**, and **vanilla JavaScript**.

---

## Key Features

- **Drag-and-Drop PDF Upload**: Client- and server-side validation for `.pdf` files up to **5 MB**, plus automatic detection of empty or scanned image-only PDFs.
- **Structured AI Evaluation**: Uses `google.genai.Client()` with `response_mime_type="application/json"` and `response_schema=AnalysisResponse` so Gemini always returns a strongly typed Pydantic payload.
- **Actionable ATS Dashboard**:
  - Animated circular SVG score badge (`0–100`) with match tier indicator
  - Executive summary of candidate fit
  - Side-by-side **Matched Skills** and **Missing Skills** chips
  - **Bullet Point Rewrites** with one-click copy-to-clipboard
  - **ATS Optimization Tips** checklist
  - One-click **Download Report (.md)** export
  - Persistent Dark / Light theme toggle and **Load Sample JD** helper

---

## Architecture Flow

```text
[Browser UI: frontend/index.html + app.js]
        │
        │  POST /api/analyze (multipart/form-data: resume_file + job_description)
        ▼
[FastAPI: app/main.py]
        │  1. Validate file extension/MIME (400) & <= 5 MB size (413)
        │  2. Validate non-empty job description (400)
        ▼
[PDF Parser: app/pdf_parser.py]
        │  3. Extract & normalize text with pypdf (raises ValueError -> 422 if empty/scanned)
        ▼
[LLM Analyzer: app/llm_analyzer.py]
        │  4. Call google.genai.Client().models.generate_content(...)
        │     with response_schema=AnalysisResponse & response_mime_type="application/json"
        ▼
[Pydantic Response: app/schemas.py]
        │  5. Return validated AnalysisResponse JSON -> Rendered in UI + Exportable to .md
```

---

## Project Structure

```text
ai-resume-ats-matcher/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, POST /api/analyze endpoint, error handlers, static frontend mount
│   ├── schemas.py           # Pydantic models: BulletRewrite and AnalysisResponse
│   ├── pdf_parser.py        # extract_text_from_pdf(file_bytes) using pypdf
│   ├── llm_analyzer.py      # Gemini integration with structured JSON schema output
│   └── config.py            # Loads GEMINI_API_KEY and GEMINI_MODEL via python-dotenv
├── frontend/
│   ├── index.html           # Dark/light SaaS dashboard (Tailwind CSS CDN)
│   └── app.js               # Upload handling, animated score badge, copy buttons, .md export
├── tests/
│   └── test_api.py          # Pytest suite for validation, PDF parsing, and mocked LLM calls
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

---

## Local Setup

### 1. Create and activate a virtual environment

```bash
python -m venv venv
```

**Windows (PowerShell):**
```powershell
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
source venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and add your Gemini API key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 4. Run the application

```bash
uvicorn app.main:app --reload
```

- **Web Dashboard:** http://127.0.0.1:8000/
- **Interactive API Docs (Swagger UI):** http://127.0.0.1:8000/docs

### 5. Run tests

```bash
pytest -v
```

---

## API Documentation

### `GET /api/health`
Returns service status and the configured Gemini model.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "model": "gemini-3.5-flash-lite"
}
```

### `POST /api/analyze`
Accepts `multipart/form-data`:
- `resume_file`: PDF file (`.pdf`, max 5 MB)
- `job_description`: Target job description text

**Response (`200 OK`):**
```json
{
  "overall_score": 84,
  "summary": "Strong Python and FastAPI alignment with minor gaps in container orchestration.",
  "matched_skills": ["Python", "FastAPI", "Pydantic", "Pytest"],
  "missing_skills": ["Docker", "Kubernetes"],
  "bullet_rewrites": [
    {
      "original": "Built backend endpoints for internal tools.",
      "improved": "Architected FastAPI REST endpoints validated with Pydantic schemas, reducing API error rates by [X%].",
      "reason": "Incorporates target stack keywords and measurable impact framing."
    }
  ],
  "ats_tips": [
    "Add explicit Docker experience or project references in your Skills section."
  ]
}
```

**Error Responses:**
- `400 Bad Request`: Non-PDF file uploaded or empty job description.
- `413 Content Too Large`: PDF exceeds 5 MB limit.
- `422 Unprocessable Entity`: Empty, corrupted, encrypted, or scanned image-only PDF.
- `500 Internal Server Error`: Missing `GEMINI_API_KEY` or unexpected server error.
- `502 Bad Gateway`: Upstream Gemini API failure or invalid response payload.

---

## Interview Talking Points

1. **Guaranteed Structured Outputs**: Instead of brittle regex/JSON-fence parsing around free-form LLM text, `llm_analyzer.py` passes `response_schema=AnalysisResponse` with `response_mime_type="application/json"` directly to the `google-genai` SDK and validates via Pydantic.
2. **Defensive File & Memory Handling**: `main.py` validates both file extension and MIME type upfront (`400`), reads at most `5 MB + 1 byte` to fail fast on oversized uploads (`413`) without exhausting memory, and runs blocking PDF/LLM work in FastAPI's threadpool (`run_in_threadpool`) so the asyncio event loop stays responsive.
3. **Scanned PDF Detection**: `pdf_parser.py` normalizes extracted text across pages and enforces a minimum character threshold (`ValueError` -> `422`) so image-only scans produce a clear user-facing error instead of wasting LLM tokens.
4. **Clean Route Precedence**: All `/api/*` endpoints are registered before mounting `StaticFiles(..., html=True)` at `/`, allowing a single `uvicorn` process to serve the SPA, static JS, and OpenAPI `/docs` cleanly.
5. **Testability via Dependency/Boundary Isolation**: Keeping `extract_text_from_pdf` and `analyze_resume_with_gemini` pure and decoupled from FastAPI HTTP objects enables fast deterministic `pytest` tests without live network calls.
