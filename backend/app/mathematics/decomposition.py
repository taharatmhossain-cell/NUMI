from app.schemas.math import DecomposeRequest, DecomposeResponse


def decompose_to_target(payload: DecomposeRequest) -> DecomposeResponse:
    """Build a deterministic make-ten plan for two non-negative addends."""
    first, second = payload.first, payload.second
    total = first + second
    swapped = second > first
    start, other = (second, first) if swapped else (first, second)
    plain_steps = [f"{first} + {second} = {start} + {other}"] if swapped else []
    plain_steps.append(f"{start} + {other} = {total}")

    if start >= 10:
        strategy = "larger_addend_at_or_above_ten"
        moved = remainder = None
        reason = "A group of ten or more is already there, so no split is needed."
        steps = plain_steps
    elif total < 10:
        strategy = "sum_below_ten"
        moved = remainder = None
        reason = "The groups add to less than ten, so no make-ten split is needed."
        steps = plain_steps
    elif total == 10:
        strategy = "total_is_ten"
        moved = remainder = None
        reason = "The two groups make ten exactly, with nothing left over."
        steps = plain_steps
    else:
        strategy = "make_ten"
        moved = 10 - start
        remainder = other - moved
        reason = None
        steps = []
        if swapped:
            steps.append(f"{first} + {second} = {start} + {other}")
        steps.extend(
            [
                f"{start} + {other} = {start} + {moved} + {remainder}",
                f"{start} + {moved} = 10",
                f"10 + {remainder} = {total}",
            ]
        )

    return DecomposeResponse(
        first=first,
        second=second,
        total=total,
        strategy=strategy,
        swapped=swapped,
        start=start if strategy == "make_ten" else None,
        other=other if strategy == "make_ten" else None,
        moved=moved,
        remainder=remainder,
        steps=steps,
        reason=reason,
    )
