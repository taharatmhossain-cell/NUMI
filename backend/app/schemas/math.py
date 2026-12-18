from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt


class DecomposeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first: StrictInt = Field(ge=0, le=20)
    second: StrictInt = Field(ge=0, le=20)


class TutorHintRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first: StrictInt = Field(ge=0, le=20)
    second: StrictInt = Field(ge=0, le=20)
    level: StrictInt = Field(ge=1, le=3)
    group_a: StrictInt = Field(ge=0, le=40)
    group_b: StrictInt = Field(ge=0, le=40)


class DecomposeResponse(BaseModel):
    first: int
    second: int
    total: int
    strategy: Literal[
        "make_ten",
        "sum_below_ten",
        "total_is_ten",
        "larger_addend_at_or_above_ten",
    ]
    swapped: bool
    start: int | None
    other: int | None
    moved: int | None
    remainder: int | None
    steps: list[str]
    reason: str | None


class GroupsValidationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["groups"]
    first: StrictInt = Field(ge=0, le=20)
    second: StrictInt = Field(ge=0, le=20)
    group_a: StrictInt = Field(ge=0, le=40)
    group_b: StrictInt = Field(ge=0, le=40)


class AnswerValidationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["answer"]
    first: StrictInt = Field(ge=0, le=20)
    second: StrictInt = Field(ge=0, le=20)
    value: StrictInt = Field(ge=0, le=40)


ValidationRequest = Annotated[
    GroupsValidationRequest | AnswerValidationRequest,
    Field(discriminator="kind"),
]


class ValidateResponse(BaseModel):
    outcome: Literal["correct", "incorrect", "not_applicable"]
    code: Literal[
        "counts_mismatch",
        "no_split_needed",
        "ten_complete",
        "needs_more",
        "over_ten",
        "answer_correct",
        "answer_incorrect",
    ]
    strategy: Literal[
        "make_ten",
        "sum_below_ten",
        "total_is_ten",
        "larger_addend_at_or_above_ten",
    ]
