import pytest
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        (
            {"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3},
            {"outcome": "correct", "code": "ten_complete", "strategy": "make_ten"},
        ),
        (
            {"kind": "groups", "first": 8, "second": 5, "group_a": 9, "group_b": 4},
            {"outcome": "incorrect", "code": "needs_more", "strategy": "make_ten"},
        ),
        (
            {"kind": "groups", "first": 8, "second": 5, "group_a": 11, "group_b": 2},
            {"outcome": "incorrect", "code": "over_ten", "strategy": "make_ten"},
        ),
        (
            {"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 2},
            {"outcome": "incorrect", "code": "counts_mismatch", "strategy": "make_ten"},
        ),
        (
            {"kind": "groups", "first": 8, "second": 1, "group_a": 8, "group_b": 1},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "sum_below_ten",
            },
        ),
        (
            {"kind": "groups", "first": 8, "second": 2, "group_a": 8, "group_b": 2},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "total_is_ten",
            },
        ),
        (
            {"kind": "groups", "first": 10, "second": 4, "group_a": 10, "group_b": 4},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "larger_addend_at_or_above_ten",
            },
        ),
        (
            {"kind": "answer", "first": 5, "second": 8, "value": 13},
            {"outcome": "correct", "code": "answer_correct", "strategy": "make_ten"},
        ),
        (
            {"kind": "answer", "first": 5, "second": 8, "value": 12},
            {"outcome": "incorrect", "code": "answer_incorrect", "strategy": "make_ten"},
        ),
    ],
)
def test_validate_outcomes_and_exact_response_shape(body, expected):
    response = client.post("/api/math/validate", json=body)

    assert response.status_code == 200
    assert response.json() == expected
    assert set(response.json()) == {"outcome", "code", "strategy"}


@pytest.mark.parametrize(
    ("base", "field"),
    [
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, field)
        for field in ("first", "second", "group_a", "group_b")
    ]
    + [
        ({"kind": "answer", "first": 5, "second": 8, "value": 13}, field)
        for field in ("first", "second", "value")
    ],
)
@pytest.mark.parametrize("invalid", [True, "8", 8.0, None])
def test_validate_rejects_non_strict_integer_values(base, field, invalid):
    body = {**base, field: invalid}

    response = client.post("/api/math/validate", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"kind": "unknown", "first": 8, "second": 5},
        {"kind": "groups", "second": 5, "group_a": 10, "group_b": 3},
        {"kind": "groups", "first": 8, "group_a": 10, "group_b": 3},
        {"kind": "groups", "first": 8, "second": 5, "group_b": 3},
        {"kind": "groups", "first": 8, "second": 5, "group_a": 10},
        {"kind": "answer", "second": 8, "value": 13},
        {"kind": "answer", "first": 5, "value": 13},
        {"kind": "answer", "first": 5, "second": 8},
        {"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3, "extra": 1},
        {"kind": "answer", "first": 5, "second": 8, "value": 13, "extra": 1},
        {"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3, "target": 10},
        {"kind": "answer", "first": 5, "second": 8, "value": 13, "target": 10},
    ],
)
def test_validate_rejects_missing_unknown_and_extra_fields(body):
    response = client.post("/api/math/validate", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("base", "field", "invalid"),
    [
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "first", -1),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "first", 21),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "second", -1),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "second", 21),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "group_a", -1),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "group_a", 41),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "group_b", -1),
        ({"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3}, "group_b", 41),
        ({"kind": "answer", "first": 5, "second": 8, "value": 13}, "value", -1),
        ({"kind": "answer", "first": 5, "second": 8, "value": 13}, "value", 41),
    ],
)
def test_validate_rejects_out_of_range_values(base, field, invalid):
    response = client.post("/api/math/validate", json={**base, field: invalid})

    assert response.status_code == 422


def test_validate_does_not_return_expected_totals_or_group_sizes():
    response = client.post(
        "/api/math/validate",
        json={"kind": "groups", "first": 8, "second": 5, "group_a": 10, "group_b": 3},
    )

    assert response.status_code == 200
    assert response.json() == {
        "outcome": "correct",
        "code": "ten_complete",
        "strategy": "make_ten",
    }
    assert "total" not in response.json()
    assert "group_a" not in response.json()
    assert "group_b" not in response.json()
    assert "value" not in response.json()


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        (
            {"kind": "groups", "first": 0, "second": 0, "group_a": 0, "group_b": 0},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "sum_below_ten",
            },
        ),
        (
            {"kind": "groups", "first": 20, "second": 20, "group_a": 0, "group_b": 40},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "larger_addend_at_or_above_ten",
            },
        ),
        (
            {"kind": "groups", "first": 20, "second": 20, "group_a": 40, "group_b": 0},
            {
                "outcome": "not_applicable",
                "code": "no_split_needed",
                "strategy": "larger_addend_at_or_above_ten",
            },
        ),
        (
            {"kind": "answer", "first": 0, "second": 0, "value": 0},
            {"outcome": "correct", "code": "answer_correct", "strategy": "sum_below_ten"},
        ),
        (
            {"kind": "answer", "first": 20, "second": 20, "value": 40},
            {
                "outcome": "correct",
                "code": "answer_correct",
                "strategy": "larger_addend_at_or_above_ten",
            },
        ),
    ],
)
def test_validate_accepts_contract_boundary_values(body, expected):
    response = client.post("/api/math/validate", json=body)

    assert response.status_code == 200
    assert response.json() == expected


def test_counts_mismatch_precedes_no_split_needed():
    response = client.post(
        "/api/math/validate",
        json={"kind": "groups", "first": 8, "second": 2, "group_a": 8, "group_b": 1},
    )

    assert response.status_code == 200
    assert response.json() == {
        "outcome": "incorrect",
        "code": "counts_mismatch",
        "strategy": "total_is_ten",
    }


@pytest.mark.parametrize(
    "body",
    [[], None],
    ids=["top-level-array", "top-level-null"],
)
def test_validate_rejects_non_object_json_bodies_with_422(body):
    response = client.post("/api/math/validate", json=body)

    assert response.status_code == 422
