from app.mathematics.decomposition import decompose_to_target
from app.schemas.math import (
    AnswerValidationRequest,
    DecomposeRequest,
    GroupsValidationRequest,
    ValidateResponse,
)


def validate_math(payload: GroupsValidationRequest | AnswerValidationRequest) -> ValidateResponse:
    """Validate an arrangement or answer against the verified M1 result."""
    decomposition = decompose_to_target(
        DecomposeRequest(first=payload.first, second=payload.second)
    )
    strategy = decomposition.strategy

    if isinstance(payload, GroupsValidationRequest):
        if payload.group_a + payload.group_b != decomposition.total:
            outcome, code = "incorrect", "counts_mismatch"
        elif strategy != "make_ten":
            outcome, code = "not_applicable", "no_split_needed"
        elif payload.group_a == 10:
            outcome, code = "correct", "ten_complete"
        elif payload.group_a < 10:
            outcome, code = "incorrect", "needs_more"
        else:
            outcome, code = "incorrect", "over_ten"
    elif payload.value == decomposition.total:
        outcome, code = "correct", "answer_correct"
    else:
        outcome, code = "incorrect", "answer_incorrect"

    return ValidateResponse(outcome=outcome, code=code, strategy=strategy)
