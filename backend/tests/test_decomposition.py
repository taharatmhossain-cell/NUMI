import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.mathematics.decomposition import decompose_to_target
from app.schemas.math import DecomposeRequest


@pytest.mark.parametrize(
    ("first", "second", "strategy", "start", "moved", "remainder", "total"),
    [
        (8, 5, "make_ten", 8, 2, 3, 13),
        (5, 8, "make_ten", 8, 2, 3, 13),
        (7, 7, "make_ten", 7, 3, 4, 14),
        (9, 4, "make_ten", 9, 1, 3, 13),
        (4, 9, "make_ten", 9, 1, 3, 13),
        (9, 9, "make_ten", 9, 1, 8, 18),
        (8, 2, "total_is_ten", None, None, None, 10),
        (2, 8, "total_is_ten", None, None, None, 10),
        (9, 1, "total_is_ten", None, None, None, 10),
        (5, 5, "total_is_ten", None, None, None, 10),
        (8, 1, "sum_below_ten", None, None, None, 9),
        (1, 8, "sum_below_ten", None, None, None, 9),
        (8, 0, "sum_below_ten", None, None, None, 8),
        (0, 0, "sum_below_ten", None, None, None, 0),
        (10, 0, "larger_addend_at_or_above_ten", None, None, None, 10),
        (10, 4, "larger_addend_at_or_above_ten", None, None, None, 14),
        (4, 10, "larger_addend_at_or_above_ten", None, None, None, 14),
        (12, 3, "larger_addend_at_or_above_ten", None, None, None, 15),
        (20, 20, "larger_addend_at_or_above_ten", None, None, None, 40),
    ],
)
def test_decomposition_cases(first, second, strategy, start, moved, remainder, total):
    result = decompose_to_target(DecomposeRequest(first=first, second=second))

    assert result.strategy == strategy
    assert result.start == start
    assert result.moved == moved
    assert result.remainder == remainder
    assert result.total == total
    assert result.first == first
    assert result.second == second
    assert (result.start is not None) == (strategy == "make_ten")


def test_equal_addends_keep_first_addend_as_start():
    result = decompose_to_target(DecomposeRequest(first=7, second=7))

    assert result.swapped is False
    assert result.start == 7


def test_swapped_make_ten_steps_show_reordering_first():
    result = decompose_to_target(DecomposeRequest(first=5, second=8))

    assert result.swapped is True
    assert result.steps == [
        "5 + 8 = 8 + 5",
        "8 + 5 = 8 + 2 + 3",
        "8 + 2 = 10",
        "10 + 3 = 13",
    ]


client = TestClient(app)


@pytest.mark.parametrize(
    "body",
    [
        {"first": True, "second": 8},
        {"first": 8, "second": False},
        {"first": "8", "second": 2},
        {"first": 8, "second": "2"},
        {"first": 8.0, "second": 2},
        {"first": 8, "second": 2.0},
        {"first": None, "second": 2},
        {"first": 8, "second": None},
        {"first": 8},
        {"second": 2},
        {"first": -1, "second": 2},
        {"first": 8, "second": 21},
        {"first": 8, "second": 2, "target": 10},
        {"first": 8, "second": 2, "extra": 1},
    ],
)
def test_decompose_rejects_invalid_input_with_422(body):
    response = client.post("/api/math/decompose", json=body)

    assert response.status_code == 422


def test_decompose_response_has_m1_contract():
    response = client.post("/api/math/decompose", json={"first": 5, "second": 8})

    assert response.status_code == 200
    assert response.json() == {
        "first": 5,
        "second": 8,
        "total": 13,
        "strategy": "make_ten",
        "swapped": True,
        "start": 8,
        "other": 5,
        "moved": 2,
        "remainder": 3,
        "steps": [
            "5 + 8 = 8 + 5",
            "8 + 5 = 8 + 2 + 3",
            "8 + 2 = 10",
            "10 + 3 = 13",
        ],
        "reason": None,
    }


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        (
            {"first": 5, "second": 8},
            {
                "first": 5,
                "second": 8,
                "total": 13,
                "strategy": "make_ten",
                "swapped": True,
                "start": 8,
                "other": 5,
                "moved": 2,
                "remainder": 3,
                "steps": [
                    "5 + 8 = 8 + 5",
                    "8 + 5 = 8 + 2 + 3",
                    "8 + 2 = 10",
                    "10 + 3 = 13",
                ],
                "reason": None,
            },
        ),
        (
            {"first": 2, "second": 8},
            {
                "first": 2,
                "second": 8,
                "total": 10,
                "strategy": "total_is_ten",
                "swapped": True,
                "start": None,
                "other": None,
                "moved": None,
                "remainder": None,
                "steps": ["2 + 8 = 8 + 2", "8 + 2 = 10"],
                "reason": "The two groups make ten exactly, with nothing left over.",
            },
        ),
        (
            {"first": 1, "second": 8},
            {
                "first": 1,
                "second": 8,
                "total": 9,
                "strategy": "sum_below_ten",
                "swapped": True,
                "start": None,
                "other": None,
                "moved": None,
                "remainder": None,
                "steps": ["1 + 8 = 8 + 1", "8 + 1 = 9"],
                "reason": "The groups add to less than ten, so no make-ten split is needed.",
            },
        ),
        (
            {"first": 4, "second": 10},
            {
                "first": 4,
                "second": 10,
                "total": 14,
                "strategy": "larger_addend_at_or_above_ten",
                "swapped": True,
                "start": None,
                "other": None,
                "moved": None,
                "remainder": None,
                "steps": ["4 + 10 = 10 + 4", "10 + 4 = 14"],
                "reason": "A group of ten or more is already there, so no split is needed.",
            },
        ),
    ],
)
def test_decompose_complete_response_for_each_strategy(body, expected):
    response = client.post("/api/math/decompose", json=body)

    assert response.status_code == 200
    assert response.json() == expected


def test_tutor_hint_returns_three_progressive_levels_for_8_plus_5():
    messages = [
        "What do you notice about Group A and ten? Could a counter from Group B help?",
        "Group A has 8 counters. It needs 2 more to reach ten, and Group B has 5. "
        "How many empty ten-frame spaces do you see?",
        "Move 1 counter from Group B to Group A.",
    ]

    for level, expected_message in enumerate(messages, start=1):
        response = client.post(
            "/api/tutor/hint",
            json={
                "first": 8,
                "second": 5,
                "level": level,
                "group_a": 8,
                "group_b": 5,
            },
        )

        assert response.status_code == 200
        assert response.json() == {"provider": "demo", "message": expected_message}
        assert set(response.json()) == {"provider", "message"}


def test_tutor_hint_uses_verified_swapped_plan_for_5_plus_8():
    response = client.post(
        "/api/tutor/hint",
        json={"first": 5, "second": 8, "level": 3, "group_a": 8, "group_b": 5},
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": "Move 1 counter from Group B to Group A.",
    }


def test_tutor_hint_uses_current_group_counts_for_remaining_guidance():
    response = client.post(
        "/api/tutor/hint",
        json={"first": 8, "second": 5, "level": 2, "group_a": 9, "group_b": 4},
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": (
            "Group A has 9 counters. It needs 1 more to reach ten, and Group B has 4. "
            "How many empty ten-frame spaces do you see?"
        ),
    }


def test_tutor_hint_equal_operands_keep_the_first_addend_as_group_a():
    response = client.post(
        "/api/tutor/hint",
        json={"first": 7, "second": 7, "level": 2, "group_a": 7, "group_b": 7},
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": (
            "Group A has 7 counters. It needs 3 more to reach ten, and Group B has 7. "
            "How many empty ten-frame spaces do you see?"
        ),
    }


@pytest.mark.parametrize(
    ("first", "second", "group_a", "group_b", "strategy"),
    [
        (8, 1, 8, 1, "sum_below_ten"),
        (8, 2, 8, 2, "total_is_ten"),
        (4, 10, 10, 4, "larger_addend_at_or_above_ten"),
    ],
)
@pytest.mark.parametrize("level", [1, 2, 3])
def test_tutor_hint_no_split_strategies_never_suggest_moving_counters(
    first, second, group_a, group_b, strategy, level
):
    response = client.post(
        "/api/tutor/hint",
        json={
            "first": first,
            "second": second,
            "level": level,
            "group_a": group_a,
            "group_b": group_b,
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"provider", "message"}
    assert body["provider"] == "demo"
    if level == 1:
        assert body["message"] == "Look at the two groups. Do they need changing before you can add them?"
    else:
        assert "no" in body["message"].lower()
        assert "split" in body["message"].lower()
        assert "move" not in body["message"].lower()
    verified = decompose_to_target(DecomposeRequest(first=first, second=second))
    assert verified.strategy == strategy


@pytest.mark.parametrize(
    ("group_a", "group_b"),
    [(8, 4), (7, 6), (11, 2), (0, 13)],
)
def test_tutor_hint_with_inconsistent_make_ten_groups_never_suggests_a_move(
    group_a, group_b
):
    response = client.post(
        "/api/tutor/hint",
        json={
            "first": 8,
            "second": 5,
            "level": 3,
            "group_a": group_a,
            "group_b": group_b,
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": (
            "These counter counts do not match a valid arrangement for this plan. "
            "Restore the starting groups or undo moves before asking for a hint."
        ),
    }


def test_tutor_hint_at_ten_does_not_suggest_another_counter_move():
    response = client.post(
        "/api/tutor/hint",
        json={"first": 8, "second": 5, "level": 3, "group_a": 10, "group_b": 3},
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": "Group A is complete at ten. Do not move another counter; use the remaining group next.",
    }


def test_tutor_hint_rejects_reordered_groups_for_a_no_split_plan_safely():
    response = client.post(
        "/api/tutor/hint",
        json={"first": 8, "second": 1, "level": 3, "group_a": 1, "group_b": 8},
    )

    assert response.status_code == 200
    assert response.json() == {
        "provider": "demo",
        "message": (
            "These counter counts do not match a valid arrangement for this plan. "
            "Restore the starting groups or undo moves before asking for a hint."
        ),
    }


@pytest.mark.parametrize(
    ("body", "expected_status"),
    [
        ({"first": 0, "second": 0, "level": 1, "group_a": 0, "group_b": 0}, 200),
        ({"first": 20, "second": 20, "level": 3, "group_a": 20, "group_b": 20}, 200),
        ({"first": 20, "second": 20, "level": 1, "group_a": 0, "group_b": 40}, 200),
        ({"first": 20, "second": 20, "level": 3, "group_a": 40, "group_b": 0}, 200),
    ],
)
def test_tutor_hint_accepts_schema_boundaries(body, expected_status):
    response = client.post("/api/tutor/hint", json=body)

    assert response.status_code == expected_status
    assert set(response.json()) == {"provider", "message"}


@pytest.mark.parametrize(
    ("field", "invalid"),
    [
        (field, invalid)
        for field, valid_value in (
            ("first", 8),
            ("second", 5),
            ("level", 1),
            ("group_a", 8),
            ("group_b", 5),
        )
        for invalid in (True, str(valid_value), float(valid_value), None)
    ],
)
def test_tutor_hint_rejects_non_strict_integer_values(field, invalid):
    body = {"first": 8, "second": 5, "level": 1, "group_a": 8, "group_b": 5}
    body[field] = invalid

    response = client.post("/api/tutor/hint", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"second": 5, "level": 1, "group_a": 8, "group_b": 5},
        {"first": 8, "level": 1, "group_a": 8, "group_b": 5},
        {"first": 8, "second": 5, "group_a": 8, "group_b": 5},
        {"first": 8, "second": 5, "level": 1, "group_b": 5},
        {"first": 8, "second": 5, "level": 1, "group_a": 8},
        {"first": 8, "second": 5, "level": 1, "group_a": 8, "group_b": 5, "extra": 1},
        {"first": 8, "second": 5, "level": 1, "group_a": 8, "group_b": 5, "target": 10},
        [],
        None,
    ],
)
def test_tutor_hint_rejects_missing_unknown_and_non_object_bodies(body):
    response = client.post("/api/tutor/hint", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("field", "invalid"),
    [
        ("first", -1), ("first", 21),
        ("second", -1), ("second", 21),
        ("level", 0), ("level", 4),
        ("group_a", -1), ("group_a", 41),
        ("group_b", -1), ("group_b", 41),
    ],
)
def test_tutor_hint_rejects_out_of_range_values(field, invalid):
    body = {"first": 8, "second": 5, "level": 1, "group_a": 8, "group_b": 5}
    body[field] = invalid

    response = client.post("/api/tutor/hint", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("body", "expected_message"),
    [
        (
            {"first": 5, "second": 8},
            "Start with 8. Move 2 from 5 to make ten, leaving 3. "
            "5 + 8 = 8 + 5 8 + 5 = 8 + 2 + 3 8 + 2 = 10 10 + 3 = 13",
        ),
        (
            {"first": 2, "second": 8},
            "The two groups make ten exactly, with nothing left over. "
            "2 + 8 = 8 + 2 8 + 2 = 10",
        ),
        (
            {"first": 1, "second": 8},
            "The groups add to less than ten, so no make-ten split is needed. "
            "1 + 8 = 8 + 1 8 + 1 = 9",
        ),
        (
            {"first": 4, "second": 10},
            "A group of ten or more is already there, so no split is needed. "
            "4 + 10 = 10 + 4 10 + 4 = 14",
        ),
    ],
)
def test_tutor_explain_uses_verified_decomposition_for_each_strategy(
    body, expected_message
):
    response = client.post("/api/tutor/explain", json=body)

    assert response.status_code == 200
    assert response.json() == {"provider": "demo", "message": expected_message}
