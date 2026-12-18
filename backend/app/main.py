from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_cors_origins
from app.mathematics.decomposition import decompose_to_target
from app.mathematics.validation import validate_math
from app.schemas.math import (
    DecomposeRequest,
    DecomposeResponse,
    TutorHintRequest,
    ValidateResponse,
    ValidationRequest,
)
from app.tutoring.service import demo_explanation, demo_hint

app = FastAPI(title="NUMI API", description="Backend services for NUMI.", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "numi-api"}

@app.post("/api/math/decompose", response_model=DecomposeResponse)
def decompose(payload: DecomposeRequest) -> DecomposeResponse:
    return decompose_to_target(payload)

@app.post("/api/math/validate", response_model=ValidateResponse)
def validate(payload: ValidationRequest) -> ValidateResponse:
    return validate_math(payload)

@app.post("/api/tutor/hint")
def tutor_hint(payload: TutorHintRequest) -> dict[str, str]:
    decomposition = decompose_to_target(
        DecomposeRequest(first=payload.first, second=payload.second)
    )
    return demo_hint(decomposition, payload.level, payload.group_a, payload.group_b)

@app.post("/api/tutor/explain")
def tutor_explain(payload: DecomposeRequest) -> dict[str, str]:
    result = decompose_to_target(payload)
    return demo_explanation(result)
