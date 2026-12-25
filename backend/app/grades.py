from decimal import Decimal

from flask import Blueprint, g, jsonify, request

from . import audit, db
from .calculator import compute_summary
from .guards import login_required, parse_body
from .validators import TARGET_RE, SubjectIn

bp = Blueprint("grades", __name__)


def _subject_out(row):
    return {
        "id": str(row["id"]),
        "name": row["name"],
        "term": row["term"],
        "units": str(row["units"]),
        "status": row["status"],
        "grade": str(row["grade"]) if row["grade"] is not None else None,
    }


def _parse_target(raw):
    if raw in (None, ""):
        return None
    if not TARGET_RE.fullmatch(raw):
        raise ValueError("invalid target")
    value = Decimal(raw)
    if value < Decimal("1") or value > Decimal("5"):
        raise ValueError("invalid target")
    return value


@bp.get("/subjects")
@login_required
def list_subjects():
    rows = db.fetch_all(
        """
        select id, name, term, units, status, grade
        from subjects
        where user_id = %s
        order by term nulls last, created_at
        """,
        (g.user["id"],),
    )
    return jsonify(subjects=[_subject_out(row) for row in rows])


@bp.post("/subjects")
@login_required
def create_subject():
    body, error = parse_body(SubjectIn)
    if error:
        return error
    row = db.fetch_one(
        """
        insert into subjects (user_id, name, term, units, status, grade)
        values (%s, %s, %s, %s, %s, %s)
        returning id, name, term, units, status, grade
        """,
        (g.user["id"], body.name, body.term, body.units, body.status, body.grade),
    )
    audit.record("subject_created", actor_id=g.user["id"], target=row["id"])
    return jsonify(subject=_subject_out(row)), 201


@bp.put("/subjects/<uuid:subject_id>")
@login_required
def update_subject(subject_id):
    body, error = parse_body(SubjectIn)
    if error:
        return error
    row = db.fetch_one(
        """
        update subjects
        set name = %s, term = %s, units = %s, status = %s, grade = %s, updated_at = now()
        where id = %s and user_id = %s
        returning id, name, term, units, status, grade
        """,
        (body.name, body.term, body.units, body.status, body.grade, subject_id, g.user["id"]),
    )
    if row is None:
        return jsonify(error="not_found"), 404
    audit.record("subject_updated", actor_id=g.user["id"], target=subject_id)
    return jsonify(subject=_subject_out(row))


@bp.delete("/subjects/<uuid:subject_id>")
@login_required
def delete_subject(subject_id):
    removed = db.execute(
        "delete from subjects where id = %s and user_id = %s",
        (subject_id, g.user["id"]),
    )
    if removed == 0:
        return jsonify(error="not_found"), 404
    audit.record("subject_deleted", actor_id=g.user["id"], target=subject_id)
    return jsonify(ok=True)


@bp.get("/summary")
@login_required
def summary():
    try:
        target = _parse_target(request.args.get("target", "").strip())
    except ValueError:
        return jsonify(error="invalid_target"), 400
    rows = db.fetch_all(
        "select term, units, status, grade from subjects where user_id = %s",
        (g.user["id"],),
    )
    return jsonify(compute_summary(rows, target))
