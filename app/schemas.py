"""Pydantic schemas defining the structured ATS analysis response."""

from pydantic import BaseModel, Field


class BulletRewrite(BaseModel):
    """Suggested improvement for a single resume bullet point."""

    original: str = Field(
        ...,
        description="The original bullet point or statement extracted from the resume.",
    )
    improved: str = Field(
        ...,
        description="A stronger, ATS-aligned rewrite with action verbs and measurable impact.",
    )
    reason: str = Field(
        ...,
        description="Brief explanation of why this rewrite improves ATS and recruiter alignment.",
    )


class AnalysisResponse(BaseModel):
    """Structured ATS evaluation comparing a candidate resume to a job description."""

    overall_score: int = Field(
        ...,
        ge=0,
        le=100,
        description="Overall ATS match score on a 0 to 100 scale.",
    )
    summary: str = Field(
        ...,
        description="Concise executive summary of candidate fit, strengths, and key gaps.",
    )
    matched_skills: list[str] = Field(
        default_factory=list,
        description="Key skills, tools, and qualifications found in both the resume and JD.",
    )
    missing_skills: list[str] = Field(
        default_factory=list,
        description="Important skills or requirements from the JD absent or unclear in the resume.",
    )
    bullet_rewrites: list[BulletRewrite] = Field(
        default_factory=list,
        description="Targeted resume bullet rewrites tailored to the target job description.",
    )
    ats_tips: list[str] = Field(
        default_factory=list,
        description="Actionable formatting, keyword, and ATS optimization recommendations.",
    )
