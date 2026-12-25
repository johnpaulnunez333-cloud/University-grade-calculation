from decimal import ROUND_HALF_UP, Decimal

TWO_PLACES = Decimal("0.01")
ONE_PLACE = Decimal("0.1")
BEST_GRADE = Decimal("1.00")
WORST_GRADE = Decimal("5.00")
UNASSIGNED = "Unassigned"


def _money(value):
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _units(value):
    return value.quantize(ONE_PLACE, rounding=ROUND_HALF_UP)


def _gwa(weighted, units):
    if units == 0:
        return None
    return _money(weighted / units)


def _text(value):
    return None if value is None else str(value)


def _outlook(target, gwa, weighted, total_units, pending_units):
    if pending_units == 0:
        if gwa is None:
            return "no_data", None
        return ("achieved" if gwa <= target else "not_achieved"), None
    needed = (target * total_units - weighted) / pending_units
    if needed < BEST_GRADE:
        return "unreachable", None
    if needed >= WORST_GRADE:
        return "guaranteed", None
    return "possible", _money(needed)


def compute_summary(rows, target=None):
    done_units = Decimal("0")
    pending_units = Decimal("0")
    weighted = Decimal("0")
    buckets = {}

    for row in rows:
        units = Decimal(row["units"])
        label = row["term"] or UNASSIGNED
        bucket = buckets.setdefault(
            label,
            {"done_units": Decimal("0"), "weighted": Decimal("0"), "subjects": 0},
        )
        bucket["subjects"] += 1
        if row["status"] == "done":
            points = units * Decimal(row["grade"])
            done_units += units
            weighted += points
            bucket["done_units"] += units
            bucket["weighted"] += points
        else:
            pending_units += units

    total_units = done_units + pending_units
    gwa = _gwa(weighted, done_units)

    per_term = [
        {
            "term": label,
            "gwa": _text(_gwa(data["weighted"], data["done_units"])),
            "done_units": _text(_units(data["done_units"])),
            "subjects": data["subjects"],
        }
        for label, data in sorted(buckets.items(), key=lambda item: (item[0] == UNASSIGNED, item[0]))
    ]

    target_block = None
    if target is not None:
        outlook, max_average = _outlook(target, gwa, weighted, total_units, pending_units)
        target_block = {
            "value": _text(_money(target)),
            "outlook": outlook,
            "max_average_needed": _text(max_average),
        }

    return {
        "gwa": _text(gwa),
        "done_units": _text(_units(done_units)),
        "ongoing_units": _text(_units(pending_units)),
        "total_units": _text(_units(total_units)),
        "per_term": per_term,
        "target": target_block,
    }
