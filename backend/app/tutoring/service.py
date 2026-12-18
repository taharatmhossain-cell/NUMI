from app.schemas.math import DecomposeResponse


def demo_hint(
    result: DecomposeResponse, level: int, group_a: int, group_b: int
) -> dict[str, str]:
    if not _groups_match_plan(result, group_a, group_b):
        message = (
            "These counter counts do not match a valid arrangement for this plan. "
            "Restore the starting groups or undo moves before asking for a hint."
        )
        return {"provider": "demo", "message": message}

    if result.strategy != "make_ten":
        if level == 1:
            message = "Look at the two groups. Do they need changing before you can add them?"
        elif level == 2:
            reason = result.reason or "The verified plan does not require a make-ten split."
            message = f"No make-ten split is needed. {reason}"
        else:
            reason = result.reason or "The verified plan does not require a make-ten split."
            verified_steps = " ".join(result.steps)
            message = f"No make-ten split is needed. {reason} {verified_steps}".strip()
    else:
        remaining_moves = result.moved - (group_a - result.start)
        if level == 1:
            if remaining_moves == 0:
                message = "Group A has reached ten. What might you do with the counters left in Group B?"
            else:
                message = "What do you notice about Group A and ten? Could a counter from Group B help?"
        elif level == 2:
            if remaining_moves == 0:
                message = f"Group A has 10 counters already. Group B has {group_b}; no more counters need to move."
            else:
                message = (
                    f"Group A has {group_a} counters. It needs {remaining_moves} more to reach ten, "
                    f"and Group B has {group_b}. How many empty ten-frame spaces do you see?"
                )
        elif remaining_moves == 0:
            message = "Group A is complete at ten. Do not move another counter; use the remaining group next."
        else:
            message = "Move 1 counter from Group B to Group A."
    return {"provider": "demo", "message": message}


def _groups_match_plan(result: DecomposeResponse, group_a: int, group_b: int) -> bool:
    if group_a + group_b != result.total:
        return False

    if result.strategy == "make_ten":
        if result.start is None or result.other is None or result.moved is None:
            return False
        return (
            result.start <= group_a <= 10
            and 0 <= group_b <= result.other
            and group_a - result.start == result.other - group_b
            and group_a - result.start <= result.moved
        )

    initial_a, initial_b = (
        (result.second, result.first) if result.swapped else (result.first, result.second)
    )
    return group_a == initial_a and group_b == initial_b

def demo_explanation(result: DecomposeResponse) -> dict[str, str]:
    verified_steps = " ".join(result.steps)
    if result.strategy == "make_ten":
        message = (
            f"Start with {result.start}. Move {result.moved} from {result.other} "
            f"to make ten, leaving {result.remainder}. {verified_steps}"
        )
    else:
        message = f"{result.reason} {verified_steps}"

    return {"provider": "demo", "message": message}
