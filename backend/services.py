from collections.abc import Sequence
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, and_, delete, func, or_, select, update

from backend.db import activities, contacts, deals, organizations
from backend.schemas import (
    OPEN_STAGES,
    STAGE_DEFAULT_PROBABILITY,
    ActivityCreate,
    ActivityUpdate,
    ContactCreate,
    ContactUpdate,
    DealCreate,
    DealMoveRequest,
    DealStage,
    DealUpdate,
    OrganizationCreate,
    OrganizationUpdate,
)


class NotFoundError(Exception):
    pass


class DomainValidationError(Exception):
    def __init__(self, message: str, field: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.field = field


def _now() -> datetime:
    return datetime.now().replace(microsecond=0)


def _inserted_id(res: Any) -> int:
    assert res.inserted_primary_key is not None
    return int(res.inserted_primary_key[0])


def _iso_dt(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt is not None else None


def _iso_date(d: date | None) -> str | None:
    return d.isoformat() if d is not None else None


def _serialize_org(row: Any) -> dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "notes": row.notes,
        "created_at": _iso_dt(row.created_at),
        "updated_at": _iso_dt(row.updated_at),
    }


def _serialize_contact(
    row: Any, organization_name: str | None = None
) -> dict[str, Any]:
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "organization_name": organization_name,
        "name": row.name,
        "status": row.status,
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "created_at": _iso_dt(row.created_at),
        "updated_at": _iso_dt(row.updated_at),
    }


def _serialize_deal(
    row: Any,
    organization_name: str | None = None,
    contact_name: str | None = None,
) -> dict[str, Any]:
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "organization_name": organization_name,
        "contact_id": row.contact_id,
        "contact_name": contact_name,
        "name": row.name,
        "stage": row.stage,
        "value_usd": row.value_usd,
        "probability": row.probability,
        "expected_value_usd": round(row.value_usd * row.probability / 100.0),
        "close_date": _iso_date(row.close_date),
        "board_position": row.board_position,
        "created_at": _iso_dt(row.created_at),
        "updated_at": _iso_dt(row.updated_at),
    }


def _enrich_activities(conn: Connection, rows: Sequence[Any]) -> list[dict[str, Any]]:
    if not rows:
        return []

    contact_ids = {r.contact_id for r in rows if r.contact_id is not None}
    deal_ids = {r.deal_id for r in rows if r.deal_id is not None}

    contact_map: dict[int, Any] = {}
    if contact_ids:
        for c in conn.execute(select(contacts).where(contacts.c.id.in_(contact_ids))):
            contact_map[c.id] = c

    deal_map: dict[int, Any] = {}
    if deal_ids:
        for d in conn.execute(select(deals).where(deals.c.id.in_(deal_ids))):
            deal_map[d.id] = d

    org_ids = {
        c.organization_id for c in contact_map.values() if c.organization_id is not None
    } | {d.organization_id for d in deal_map.values()}
    org_map: dict[int, str] = {}
    if org_ids:
        for o in conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id.in_(org_ids)
            )
        ):
            org_map[o.id] = o.name

    result: list[dict[str, Any]] = []
    for r in rows:
        contact_row = (
            contact_map.get(r.contact_id) if r.contact_id is not None else None
        )
        deal_row = deal_map.get(r.deal_id) if r.deal_id is not None else None
        org_id = (
            deal_row.organization_id
            if deal_row is not None
            else (contact_row.organization_id if contact_row is not None else None)
        )
        result.append(
            {
                "id": r.id,
                "type": r.type,
                "contact_id": r.contact_id,
                "contact_name": contact_row.name if contact_row is not None else None,
                "deal_id": r.deal_id,
                "deal_name": deal_row.name if deal_row is not None else None,
                "organization_id": org_id,
                "organization_name": org_map.get(org_id)
                if org_id is not None
                else None,
                "description": r.description,
                "occurred_at": _iso_dt(r.occurred_at),
                "follow_up_date": _iso_date(r.follow_up_date),
                "follow_up_done": bool(r.follow_up_done),
                "created_at": _iso_dt(r.created_at),
                "updated_at": _iso_dt(r.updated_at),
            }
        )
    return result


def _require_org(conn: Connection, org_id: int) -> Any:
    row = conn.execute(
        select(organizations).where(organizations.c.id == org_id)
    ).first()
    if row is None:
        raise NotFoundError("Organization not found")
    return row


def _require_contact(conn: Connection, contact_id: int) -> Any:
    row = conn.execute(select(contacts).where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFoundError("Contact not found")
    return row


def _require_deal(conn: Connection, deal_id: int) -> Any:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFoundError("Deal not found")
    return row


def _require_activity(conn: Connection, activity_id: int) -> Any:
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFoundError("Activity not found")
    return row


# ---------------------------------------------------------------------------
# Organizations
# ---------------------------------------------------------------------------


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    org_rows = conn.execute(
        select(organizations).order_by(
            func.lower(organizations.c.name), organizations.c.id
        )
    ).all()
    contact_counts = dict(
        conn.execute(
            select(contacts.c.organization_id, func.count(contacts.c.id))
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
        ).all()
    )
    open_deal_stats = {
        row.organization_id: (row.cnt, row.total or 0)
        for row in conn.execute(
            select(
                deals.c.organization_id,
                func.count(deals.c.id).label("cnt"),
                func.coalesce(func.sum(deals.c.value_usd), 0).label("total"),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.organization_id)
        )
    }

    items: list[dict[str, Any]] = []
    for org in org_rows:
        open_cnt, open_val = open_deal_stats.get(org.id, (0, 0))
        payload = _serialize_org(org)
        payload["contacts_count"] = int(contact_counts.get(org.id, 0))
        payload["open_deals_count"] = int(open_cnt)
        payload["open_pipeline_usd"] = int(open_val)
        items.append(payload)
    return items


def create_organization(conn: Connection, data: OrganizationCreate) -> dict[str, Any]:
    now = _now()
    res = conn.execute(
        organizations.insert().values(
            name=data.name,
            website=data.website,
            industry=data.industry,
            notes=data.notes,
            created_at=now,
            updated_at=now,
        )
    )
    row = _require_org(conn, _inserted_id(res))
    payload = _serialize_org(row)
    payload["contacts_count"] = 0
    payload["open_deals_count"] = 0
    payload["open_pipeline_usd"] = 0
    return payload


def get_organization(conn: Connection, org_id: int) -> dict[str, Any]:
    org = _require_org(conn, org_id)
    contact_rows = conn.execute(
        select(contacts)
        .where(contacts.c.organization_id == org_id)
        .order_by(func.lower(contacts.c.name))
    ).all()
    contact_name_map = {c.id: c.name for c in contact_rows}

    deal_rows = conn.execute(
        select(deals)
        .where(deals.c.organization_id == org_id)
        .order_by(deals.c.updated_at.desc(), deals.c.id.desc())
    ).all()

    contact_ids = [c.id for c in contact_rows]
    deal_ids = [d.id for d in deal_rows]

    conditions = []
    if contact_ids:
        conditions.append(activities.c.contact_id.in_(contact_ids))
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))

    timeline_rows: Sequence[Any] = []
    if conditions:
        timeline_rows = conn.execute(
            select(activities)
            .where(or_(*conditions))
            .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        ).all()

    payload = _serialize_org(org)
    payload["contacts"] = [_serialize_contact(c, org.name) for c in contact_rows]
    payload["deals"] = [
        _serialize_deal(
            d, org.name, contact_name_map.get(d.contact_id) if d.contact_id else None
        )
        for d in deal_rows
    ]
    payload["timeline"] = _enrich_activities(conn, timeline_rows)
    return payload


def update_organization(
    conn: Connection, org_id: int, data: OrganizationUpdate
) -> dict[str, Any]:
    _require_org(conn, org_id)
    now = _now()
    conn.execute(
        update(organizations)
        .where(organizations.c.id == org_id)
        .values(
            name=data.name,
            website=data.website,
            industry=data.industry,
            notes=data.notes,
            updated_at=now,
        )
    )
    row = _require_org(conn, org_id)
    return _serialize_org(row)


def get_organization_delete_impact(conn: Connection, org_id: int) -> dict[str, int]:
    _require_org(conn, org_id)
    contact_ids = [
        r.id
        for r in conn.execute(
            select(contacts.c.id).where(contacts.c.organization_id == org_id)
        )
    ]
    deal_ids = [
        r.id
        for r in conn.execute(
            select(deals.c.id).where(deals.c.organization_id == org_id)
        )
    ]
    conditions = []
    if contact_ids:
        conditions.append(activities.c.contact_id.in_(contact_ids))
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))

    activities_count = 0
    if conditions:
        activities_count = int(
            conn.execute(
                select(func.count(func.distinct(activities.c.id))).where(
                    or_(*conditions)
                )
            ).scalar_one()
        )

    return {
        "contacts_count": len(contact_ids),
        "deals_count": len(deal_ids),
        "activities_count": activities_count,
    }


def delete_organization(conn: Connection, org_id: int) -> None:
    _require_org(conn, org_id)
    contact_ids = [
        r.id
        for r in conn.execute(
            select(contacts.c.id).where(contacts.c.organization_id == org_id)
        )
    ]
    deal_ids = [
        r.id
        for r in conn.execute(
            select(deals.c.id).where(deals.c.organization_id == org_id)
        )
    ]
    conditions = []
    if contact_ids:
        conditions.append(activities.c.contact_id.in_(contact_ids))
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))

    if conditions:
        conn.execute(delete(activities).where(or_(*conditions)))
    if deal_ids:
        conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
    if contact_ids:
        conn.execute(
            update(deals)
            .where(deals.c.contact_id.in_(contact_ids))
            .values(contact_id=None, updated_at=_now())
        )
        conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


# ---------------------------------------------------------------------------
# Contacts
# ---------------------------------------------------------------------------


def list_contacts(conn: Connection, status: str | None = None) -> list[dict[str, Any]]:
    stmt = (
        select(contacts, organizations.c.name.label("org_name"))
        .select_from(
            contacts.outerjoin(
                organizations, contacts.c.organization_id == organizations.c.id
            )
        )
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    if status and status != "all":
        stmt = stmt.where(contacts.c.status == status)
    rows = conn.execute(stmt).all()
    return [_serialize_contact(r, r.org_name) for r in rows]


def create_contact(conn: Connection, data: ContactCreate) -> dict[str, Any]:
    org_name: str | None = None
    if data.organization_id is not None:
        org = conn.execute(
            select(organizations).where(organizations.c.id == data.organization_id)
        ).first()
        if org is None:
            raise DomainValidationError(
                "Selected organization does not exist", field="organization_id"
            )
        org_name = org.name

    now = _now()
    res = conn.execute(
        contacts.insert().values(
            organization_id=data.organization_id,
            name=data.name,
            status=data.status,
            email=data.email,
            phone=data.phone,
            job_title=data.job_title,
            created_at=now,
            updated_at=now,
        )
    )
    row = _require_contact(conn, _inserted_id(res))
    return _serialize_contact(row, org_name)


def get_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    contact = _require_contact(conn, contact_id)
    org = None
    if contact.organization_id is not None:
        org = conn.execute(
            select(organizations).where(organizations.c.id == contact.organization_id)
        ).first()

    deal_rows = conn.execute(
        select(deals, organizations.c.name.label("org_name"))
        .select_from(
            deals.join(organizations, deals.c.organization_id == organizations.c.id)
        )
        .where(deals.c.contact_id == contact_id)
        .order_by(deals.c.updated_at.desc(), deals.c.id.desc())
    ).all()
    deal_ids = [d.id for d in deal_rows]

    conditions = [activities.c.contact_id == contact_id]
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))

    timeline_rows = conn.execute(
        select(activities)
        .where(or_(*conditions))
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    ).all()

    payload = _serialize_contact(contact, org.name if org else None)
    payload["organization"] = _serialize_org(org) if org else None
    payload["deals"] = [_serialize_deal(d, d.org_name, contact.name) for d in deal_rows]
    payload["timeline"] = _enrich_activities(conn, timeline_rows)
    return payload


def update_contact(
    conn: Connection, contact_id: int, data: ContactUpdate
) -> dict[str, Any]:
    _require_contact(conn, contact_id)
    org_name: str | None = None
    if data.organization_id is not None:
        org = conn.execute(
            select(organizations).where(organizations.c.id == data.organization_id)
        ).first()
        if org is None:
            raise DomainValidationError(
                "Selected organization does not exist", field="organization_id"
            )
        org_name = org.name

    now = _now()
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(
            organization_id=data.organization_id,
            name=data.name,
            status=data.status,
            email=data.email,
            phone=data.phone,
            job_title=data.job_title,
            updated_at=now,
        )
    )
    row = _require_contact(conn, contact_id)
    return _serialize_contact(row, org_name)


def get_contact_delete_impact(conn: Connection, contact_id: int) -> dict[str, int]:
    _require_contact(conn, contact_id)
    deals_unlinked = int(
        conn.execute(
            select(func.count(deals.c.id)).where(deals.c.contact_id == contact_id)
        ).scalar_one()
    )
    activities_count = int(
        conn.execute(
            select(func.count(activities.c.id)).where(
                activities.c.contact_id == contact_id
            )
        ).scalar_one()
    )
    return {
        "deals_unlinked_count": deals_unlinked,
        "activities_count": activities_count,
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    _require_contact(conn, contact_id)
    now = _now()
    conn.execute(
        update(deals)
        .where(deals.c.contact_id == contact_id)
        .values(contact_id=None, updated_at=now)
    )
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


# ---------------------------------------------------------------------------
# Deals & Pipeline
# ---------------------------------------------------------------------------


def _next_board_position(conn: Connection, stage: DealStage) -> float:
    max_pos = conn.execute(
        select(func.max(deals.c.board_position)).where(deals.c.stage == stage)
    ).scalar_one()
    return float((max_pos or 0.0) + 1.0)


def _compute_deals_summary(deal_items: list[dict[str, Any]]) -> dict[str, int]:
    open_deals = [d for d in deal_items if d["stage"] in OPEN_STAGES]
    open_pipeline = sum(d["value_usd"] for d in open_deals)
    expected_revenue = round(
        sum(d["value_usd"] * d["probability"] / 100.0 for d in open_deals)
    )
    return {
        "open_pipeline_usd": int(open_pipeline),
        "expected_revenue_usd": int(expected_revenue),
        "open_deals_count": len(open_deals),
    }


def list_deals(conn: Connection, view: str = "table") -> dict[str, Any]:
    stmt = select(
        deals,
        organizations.c.name.label("org_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(
        deals.join(
            organizations, deals.c.organization_id == organizations.c.id
        ).outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )
    if view == "board":
        stmt = stmt.order_by(deals.c.board_position.asc(), deals.c.id.asc())
    else:
        stmt = stmt.order_by(deals.c.updated_at.desc(), deals.c.id.desc())

    rows = conn.execute(stmt).all()
    items = [_serialize_deal(r, r.org_name, r.contact_name) for r in rows]
    return {
        "deals": items,
        "summary": _compute_deals_summary(items),
    }


def _apply_auto_close_date(
    stage: DealStage, close_date: date | None, today_val: date
) -> date | None:
    if stage in ("Won", "Lost"):
        if close_date is None or close_date > today_val:
            return today_val
    return close_date


def create_deal(conn: Connection, data: DealCreate) -> dict[str, Any]:
    org = conn.execute(
        select(organizations).where(organizations.c.id == data.organization_id)
    ).first()
    if org is None:
        raise DomainValidationError(
            "Selected organization does not exist", field="organization_id"
        )

    contact_name: str | None = None
    if data.contact_id is not None:
        contact = conn.execute(
            select(contacts).where(contacts.c.id == data.contact_id)
        ).first()
        if contact is None:
            raise DomainValidationError(
                "Selected contact does not exist", field="contact_id"
            )
        contact_name = contact.name

    today_val = data.today or date.today()
    probability = (
        data.probability
        if data.probability is not None
        else STAGE_DEFAULT_PROBABILITY[data.stage]
    )
    close_date = _apply_auto_close_date(data.stage, data.close_date, today_val)
    now = _now()

    if data.target_position is not None:
        existing_ids = [
            r.id
            for r in conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == data.stage)
                .order_by(deals.c.board_position.asc(), deals.c.id.asc())
            )
        ]
        clamped_idx = max(0, min(data.target_position, len(existing_ids)))
        board_position = float(clamped_idx + 1)
    else:
        existing_ids = []
        clamped_idx = 0
        board_position = _next_board_position(conn, data.stage)

    res = conn.execute(
        deals.insert().values(
            organization_id=data.organization_id,
            contact_id=data.contact_id,
            name=data.name,
            stage=data.stage,
            value_usd=data.value_usd,
            probability=probability,
            close_date=close_date,
            board_position=board_position,
            created_at=now,
            updated_at=now,
        )
    )
    new_id = _inserted_id(res)
    if data.target_position is not None and existing_ids:
        ordered_ids = existing_ids[:clamped_idx] + [new_id] + existing_ids[clamped_idx:]
        for idx, did in enumerate(ordered_ids):
            conn.execute(
                update(deals)
                .where(deals.c.id == did)
                .values(board_position=float(idx + 1))
            )

    row = _require_deal(conn, new_id)
    return _serialize_deal(row, org.name, contact_name)


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    deal = _require_deal(conn, deal_id)
    org = _require_org(conn, deal.organization_id)
    contact = (
        conn.execute(select(contacts).where(contacts.c.id == deal.contact_id)).first()
        if deal.contact_id is not None
        else None
    )
    timeline_rows = conn.execute(
        select(activities)
        .where(activities.c.deal_id == deal_id)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    ).all()

    payload = _serialize_deal(deal, org.name, contact.name if contact else None)
    payload["organization"] = _serialize_org(org)
    payload["contact"] = _serialize_contact(contact, org.name) if contact else None
    payload["timeline"] = _enrich_activities(conn, timeline_rows)
    return payload


def _insert_stage_change_activity(
    conn: Connection, deal_id: int, old_stage: str, new_stage: str, now: datetime
) -> None:
    conn.execute(
        activities.insert().values(
            type="stage_change",
            contact_id=None,
            deal_id=deal_id,
            description=f"Moved from {old_stage} to {new_stage}",
            occurred_at=now,
            follow_up_date=None,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
        )
    )


def update_deal(conn: Connection, deal_id: int, data: DealUpdate) -> dict[str, Any]:
    existing = _require_deal(conn, deal_id)
    org = conn.execute(
        select(organizations).where(organizations.c.id == data.organization_id)
    ).first()
    if org is None:
        raise DomainValidationError(
            "Selected organization does not exist", field="organization_id"
        )

    contact_name: str | None = None
    if data.contact_id is not None:
        contact = conn.execute(
            select(contacts).where(contacts.c.id == data.contact_id)
        ).first()
        if contact is None:
            raise DomainValidationError(
                "Selected contact does not exist", field="contact_id"
            )
        contact_name = contact.name

    today_val = data.today or date.today()
    stage_changed = data.stage != existing.stage
    now = _now()

    if stage_changed:
        probability = STAGE_DEFAULT_PROBABILITY[data.stage]
        board_position = _next_board_position(conn, data.stage)
        close_date = _apply_auto_close_date(data.stage, data.close_date, today_val)
    else:
        probability = data.probability
        board_position = existing.board_position
        close_date = data.close_date

    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            organization_id=data.organization_id,
            contact_id=data.contact_id,
            name=data.name,
            stage=data.stage,
            value_usd=data.value_usd,
            probability=probability,
            close_date=close_date,
            board_position=board_position,
            updated_at=now,
        )
    )

    if stage_changed:
        _insert_stage_change_activity(conn, deal_id, existing.stage, data.stage, now)

    row = _require_deal(conn, deal_id)
    return _serialize_deal(row, org.name, contact_name)


def move_deal(conn: Connection, deal_id: int, data: DealMoveRequest) -> dict[str, Any]:
    existing = _require_deal(conn, deal_id)
    old_stage: DealStage = existing.stage
    new_stage: DealStage = data.stage
    stage_changed = old_stage != new_stage
    today_val = data.today or date.today()
    now = _now()

    target_other_ids = [
        r.id
        for r in conn.execute(
            select(deals.c.id)
            .where(and_(deals.c.stage == new_stage, deals.c.id != deal_id))
            .order_by(deals.c.board_position.asc(), deals.c.id.asc())
        )
    ]
    clamped_idx = max(0, min(data.target_index, len(target_other_ids)))
    ordered_ids = (
        target_other_ids[:clamped_idx] + [deal_id] + target_other_ids[clamped_idx:]
    )

    if stage_changed:
        probability = STAGE_DEFAULT_PROBABILITY[new_stage]
        close_date = _apply_auto_close_date(new_stage, existing.close_date, today_val)
    else:
        probability = existing.probability
        close_date = existing.close_date

    for idx, did in enumerate(ordered_ids):
        pos = float(idx + 1)
        if did == deal_id:
            conn.execute(
                update(deals)
                .where(deals.c.id == deal_id)
                .values(
                    stage=new_stage,
                    probability=probability,
                    close_date=close_date,
                    board_position=pos,
                    updated_at=now,
                )
            )
        else:
            conn.execute(
                update(deals).where(deals.c.id == did).values(board_position=pos)
            )

    if stage_changed:
        old_remaining_ids = [
            r.id
            for r in conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == old_stage)
                .order_by(deals.c.board_position.asc(), deals.c.id.asc())
            )
        ]
        for idx, did in enumerate(old_remaining_ids):
            conn.execute(
                update(deals)
                .where(deals.c.id == did)
                .values(board_position=float(idx + 1))
            )
        _insert_stage_change_activity(conn, deal_id, old_stage, new_stage, now)

    board = list_deals(conn, view="board")
    moved = next(d for d in board["deals"] if d["id"] == deal_id)
    return {"deal": moved, "board": board}


def get_deal_delete_impact(conn: Connection, deal_id: int) -> dict[str, int]:
    _require_deal(conn, deal_id)
    activities_count = int(
        conn.execute(
            select(func.count(activities.c.id)).where(activities.c.deal_id == deal_id)
        ).scalar_one()
    )
    return {"activities_count": activities_count}


def delete_deal(conn: Connection, deal_id: int) -> None:
    _require_deal(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------


def _normalize_occurred_at(dt: datetime) -> datetime:
    if dt.tzinfo is not None:
        dt = dt.astimezone().replace(tzinfo=None)
    return dt.replace(microsecond=0)


def create_activity(conn: Connection, data: ActivityCreate) -> dict[str, Any]:
    if data.contact_id is not None:
        if (
            conn.execute(
                select(contacts.c.id).where(contacts.c.id == data.contact_id)
            ).first()
            is None
        ):
            raise DomainValidationError(
                "Selected contact does not exist", field="contact_id"
            )
    if data.deal_id is not None:
        if (
            conn.execute(select(deals.c.id).where(deals.c.id == data.deal_id)).first()
            is None
        ):
            raise DomainValidationError("Selected deal does not exist", field="deal_id")

    now = _now()
    occurred_at = _normalize_occurred_at(data.occurred_at or now)
    res = conn.execute(
        activities.insert().values(
            type=data.type,
            contact_id=data.contact_id,
            deal_id=data.deal_id,
            description=data.description,
            occurred_at=occurred_at,
            follow_up_date=data.follow_up_date,
            follow_up_done=data.follow_up_done,
            created_at=now,
            updated_at=now,
        )
    )
    row = _require_activity(conn, _inserted_id(res))
    return _enrich_activities(conn, [row])[0]


def update_activity(
    conn: Connection, activity_id: int, data: ActivityUpdate
) -> dict[str, Any]:
    existing = _require_activity(conn, activity_id)
    if existing.type == "stage_change":
        raise DomainValidationError("Stage-change timeline entries cannot be edited")

    if data.contact_id is not None:
        if (
            conn.execute(
                select(contacts.c.id).where(contacts.c.id == data.contact_id)
            ).first()
            is None
        ):
            raise DomainValidationError(
                "Selected contact does not exist", field="contact_id"
            )
    if data.deal_id is not None:
        if (
            conn.execute(select(deals.c.id).where(deals.c.id == data.deal_id)).first()
            is None
        ):
            raise DomainValidationError("Selected deal does not exist", field="deal_id")

    now = _now()
    occurred_at = _normalize_occurred_at(data.occurred_at or existing.occurred_at)
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(
            type=data.type,
            contact_id=data.contact_id,
            deal_id=data.deal_id,
            description=data.description,
            occurred_at=occurred_at,
            follow_up_date=data.follow_up_date,
            follow_up_done=data.follow_up_done,
            updated_at=now,
        )
    )
    row = _require_activity(conn, activity_id)
    return _enrich_activities(conn, [row])[0]


def toggle_follow_up(
    conn: Connection, activity_id: int, follow_up_done: bool
) -> dict[str, Any]:
    _require_activity(conn, activity_id)
    now = _now()
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(follow_up_done=follow_up_done, updated_at=now)
    )
    row = _require_activity(conn, activity_id)
    return _enrich_activities(conn, [row])[0]


def delete_activity(conn: Connection, activity_id: int) -> None:
    _require_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------


def _shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    total = (year * 12 + (month - 1)) + delta
    return total // 12, (total % 12) + 1


def get_dashboard(conn: Connection, today: date | None = None) -> dict[str, Any]:
    today_val = today or date.today()
    all_deals = conn.execute(select(deals)).all()

    open_deals = [d for d in all_deals if d.stage in OPEN_STAGES]
    open_pipeline_usd = sum(d.value_usd for d in open_deals)
    expected_revenue_usd = round(
        sum(d.value_usd * d.probability / 100.0 for d in open_deals)
    )
    late_deals_count = sum(
        1 for d in open_deals if d.close_date is not None and d.close_date < today_val
    )

    # Trailing 12 calendar months (oldest -> current month)
    months: list[tuple[int, int]] = [
        _shift_month(today_val.year, today_val.month, offset)
        for offset in range(-11, 1)
    ]
    month_buckets: dict[str, dict[str, Any]] = {}
    for y, m in months:
        key = f"{y:04d}-{m:02d}"
        label = date(y, m, 1).strftime("%b %y")
        month_buckets[key] = {
            "month": key,
            "label": label,
            "revenue_usd": 0,
            "deals_count": 0,
        }

    won_revenue_12m_usd = 0
    won_deals_12m_count = 0
    for d in all_deals:
        if d.stage == "Won" and d.close_date is not None:
            key = f"{d.close_date.year:04d}-{d.close_date.month:02d}"
            if key in month_buckets:
                month_buckets[key]["revenue_usd"] += d.value_usd
                month_buckets[key]["deals_count"] += 1
                won_revenue_12m_usd += d.value_usd
                won_deals_12m_count += 1

    monthly_won_series = [month_buckets[f"{y:04d}-{m:02d}"] for y, m in months]

    funnel_stages: list[DealStage] = [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]
    pipeline_funnel: list[dict[str, Any]] = []
    for stage in funnel_stages:
        stage_deals = [d for d in all_deals if d.stage == stage]
        pipeline_funnel.append(
            {
                "stage": stage,
                "default_probability": STAGE_DEFAULT_PROBABILITY[stage],
                "deals_count": len(stage_deals),
                "total_value_usd": sum(d.value_usd for d in stage_deals),
                "expected_value_usd": round(
                    sum(d.value_usd * d.probability / 100.0 for d in stage_deals)
                ),
            }
        )

    horizon = today_val + timedelta(days=7)
    follow_up_rows = conn.execute(
        select(activities)
        .where(
            and_(
                activities.c.follow_up_date.is_not(None),
                activities.c.follow_up_done.is_(False),
                activities.c.follow_up_date <= horizon,
            )
        )
        .order_by(activities.c.follow_up_date.asc(), activities.c.id.asc())
    ).all()
    enriched_follow_ups = _enrich_activities(conn, follow_up_rows)
    for item, row in zip(enriched_follow_ups, follow_up_rows):
        item["is_overdue"] = row.follow_up_date < today_val
        item["days_until_due"] = (row.follow_up_date - today_val).days

    recent_rows = conn.execute(
        select(activities)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(12)
    ).all()
    recent_activities = _enrich_activities(conn, recent_rows)

    return {
        "today": _iso_date(today_val),
        "kpis": {
            "open_pipeline_usd": int(open_pipeline_usd),
            "expected_revenue_usd": int(expected_revenue_usd),
            "won_revenue_12m_usd": int(won_revenue_12m_usd),
            "won_deals_12m_count": int(won_deals_12m_count),
            "open_deals_count": len(open_deals),
            "late_deals_count": int(late_deals_count),
        },
        "monthly_won_series": monthly_won_series,
        "pipeline_funnel": pipeline_funnel,
        "follow_ups": enriched_follow_ups,
        "recent_activities": recent_activities,
    }
