"""PDF text extraction utilities built on pypdf."""

import io
import re

from pypdf import PdfReader
from pypdf.errors import PdfReadError

MIN_EXTRACTED_CHARS: int = 30


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract and normalize readable text from a PDF byte payload.

    Args:
        file_bytes: Raw bytes of the uploaded PDF file.

    Returns:
        Normalized plain-text content extracted across all pages.

    Raises:
        ValueError: If the payload is empty, unreadable, encrypted, or yields
            too little text (indicating an empty or scanned image-only PDF).
    """
    if not file_bytes or not file_bytes.strip():
        raise ValueError("The uploaded PDF file is empty.")

    try:
        reader = PdfReader(io.BytesIO(file_bytes))
    except PdfReadError as exc:
        raise ValueError("Unable to parse the uploaded file as a valid PDF.") from exc
    except Exception as exc:
        raise ValueError("Failed to read the PDF document.") from exc

    if reader.is_encrypted:
        try:
            decrypt_result = reader.decrypt("")
            if decrypt_result == 0:
                raise ValueError(
                    "The PDF is password-protected. Please upload an unencrypted PDF."
                )
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError(
                "The PDF is encrypted and could not be read. Please upload an unencrypted PDF."
            ) from exc

    if not reader.pages:
        raise ValueError("The uploaded PDF contains no pages.")

    page_texts: list[str] = []
    for page in reader.pages:
        extracted = page.extract_text() or ""
        cleaned = _normalize_page_text(extracted)
        if cleaned:
            page_texts.append(cleaned)

    full_text = "\n\n".join(page_texts).strip()
    non_whitespace_count = len(re.sub(r"\s+", "", full_text))

    if non_whitespace_count < MIN_EXTRACTED_CHARS:
        raise ValueError(
            "No readable text was found in the PDF. It may be empty or a scanned image-only PDF."
        )

    return full_text


def _normalize_page_text(text: str) -> str:
    """Collapse redundant whitespace while preserving line breaks for bullet lists."""
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    non_empty_lines = [line for line in lines if line]
    return "\n".join(non_empty_lines)
