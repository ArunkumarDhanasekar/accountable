import argparse
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Engine, delete, func, select

from backend.db import (
    activities,
    contacts,
    create_db_engine,
    deals,
    init_db,
    organizations,
)
from backend.schemas import STAGE_DEFAULT_PROBABILITY


def _shift_month_date(base: date, months_delta: int, day: int) -> date:
    total = (base.year * 12 + (base.month - 1)) + months_delta
    year = total // 12
    month = (total % 12) + 1
    clamped_day = min(day, 28)
    return date(year, month, clamped_day)


def _inserted_id(res: Any) -> int:
    assert res.inserted_primary_key is not None
    return int(res.inserted_primary_key[0])


def _is_db_empty(engine: Engine) -> bool:
    with engine.connect() as conn:
        for table in (organizations, contacts, deals, activities):
            count = conn.execute(select(func.count()).select_from(table)).scalar_one()
            if count > 0:
                return False
    return True


def _insert_sample_data(engine: Engine, today: date | None = None) -> None:
    ref_today = today or date.today()
    now = datetime.combine(ref_today, datetime.now().time()).replace(microsecond=0)

    with engine.begin() as conn:
        org_rows = [
            {
                "name": "Northstar Manufacturing",
                "website": "https://northstarmfg.example.com",
                "industry": "Manufacturing",
                "notes": (
                    "Mid-market precision components supplier expanding two plants"
                    " in the Midwest."
                ),
            },
            {
                "name": "Harborline Logistics",
                "website": "https://harborlinelogistics.example.com",
                "industry": "Logistics",
                "notes": (
                    "Regional cold-chain freight carrier modernizing dispatch and"
                    " warehouse tracking."
                ),
            },
            {
                "name": "Clearview Health Partners",
                "website": "https://clearviewhealth.example.com",
                "industry": "Healthcare",
                "notes": (
                    "Multi-clinic outpatient network evaluating unified patient"
                    " billing and intake."
                ),
            },
            {
                "name": "Solstice Grid Systems",
                "website": "https://solsticegrid.example.com",
                "industry": "Renewable Energy",
                "notes": (
                    "Commercial solar and battery microgrid developer with 14"
                    " active municipal sites."
                ),
            },
            {
                "name": "Quarry Cloud Software",
                "website": "https://quarrycloud.example.com",
                "industry": "Software",
                "notes": (
                    "B2B developer tooling company scaling enterprise security and"
                    " compliance workflows."
                ),
            },
            {
                "name": "Alder & Pine Hospitality",
                "website": "https://alderpinehotels.example.com",
                "industry": "Hospitality",
                "notes": (
                    "Boutique hotel group with 9 properties upgrading procurement"
                    " and guest ops."
                ),
            },
        ]
        org_ids: list[int] = []
        for row in org_rows:
            res = conn.execute(
                organizations.insert().values(**row, created_at=now, updated_at=now)
            )
            org_ids.append(_inserted_id(res))

        contact_rows = [
            {
                "organization_id": org_ids[0],
                "name": "Elena Vance",
                "status": "customer",
                "email": "elena.vance@northstarmfg.example.com",
                "phone": "+1 (312) 555-0142",
                "job_title": "VP of Operations",
            },
            {
                "organization_id": org_ids[0],
                "name": "Marcus Chen",
                "status": "qualified",
                "email": "m.chen@northstarmfg.example.com",
                "phone": "+1 (312) 555-0188",
                "job_title": "Plant Controller",
            },
            {
                "organization_id": org_ids[1],
                "name": "Priya Nair",
                "status": "customer",
                "email": "priya@harborlinelogistics.example.com",
                "phone": "+1 (206) 555-0119",
                "job_title": "Director of Fleet Ops",
            },
            {
                "organization_id": org_ids[1],
                "name": "Devon Brooks",
                "status": "lead",
                "email": "dbrooks@harborlinelogistics.example.com",
                "phone": "+1 (206) 555-0174",
                "job_title": "Warehouse Manager",
            },
            {
                "organization_id": org_ids[2],
                "name": "Dr. Hannah Kim",
                "status": "qualified",
                "email": "hannah.kim@clearviewhealth.example.com",
                "phone": "+1 (617) 555-0163",
                "job_title": "Chief Medical Officer",
            },
            {
                "organization_id": org_ids[3],
                "name": "Mateo Alvarez",
                "status": "customer",
                "email": "malvarez@solsticegrid.example.com",
                "phone": "+1 (512) 555-0130",
                "job_title": "Head of Procurement",
            },
            {
                "organization_id": org_ids[4],
                "name": "Claire Lindqvist",
                "status": "qualified",
                "email": "claire@quarrycloud.example.com",
                "phone": "+1 (415) 555-0195",
                "job_title": "VP of Engineering",
            },
            {
                "organization_id": org_ids[5],
                "name": "Julian Mercer",
                "status": "lead",
                "email": "jmercer@alderpinehotels.example.com",
                "phone": "+1 (503) 555-0122",
                "job_title": "General Manager",
            },
            {
                "organization_id": org_ids[5],
                "name": "Nadia Patel",
                "status": "customer",
                "email": "nadia@alderpinehotels.example.com",
                "phone": "+1 (503) 555-0151",
                "job_title": "Director of Finance",
            },
            # Standalone leads (organization_id = None)
            {
                "organization_id": None,
                "name": "Owen Gallagher",
                "status": "lead",
                "email": "owen.gallagher@independent.example.com",
                "phone": "+1 (646) 555-0108",
                "job_title": "Operations Consultant",
            },
            {
                "organization_id": None,
                "name": "Sora Takahashi",
                "status": "lead",
                "email": "sora.t@atelierops.example.com",
                "phone": "+1 (415) 555-0169",
                "job_title": "Founder",
            },
        ]
        contact_ids: list[int] = []
        for row in contact_rows:
            res = conn.execute(
                contacts.insert().values(**row, created_at=now, updated_at=now)
            )
            contact_ids.append(_inserted_id(res))

        # 16 deals across all 6 stages
        # Includes past-due open deals (late), future open deals, custom probability
        # override, and Won/Lost deals spread over the last 10 months.
        deal_specs = [
            # New (2)
            {
                "organization_id": org_ids[1],
                "contact_id": contact_ids[3],
                "name": "Seattle Cold-Chain Telemetry",
                "stage": "New",
                "value_usd": 24000,
                "probability": STAGE_DEFAULT_PROBABILITY["New"],
                "close_date": ref_today + timedelta(days=45),
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[5],
                "contact_id": contact_ids[7],
                "name": "Portland Boutique POS Refresh",
                "stage": "New",
                "value_usd": 18500,
                "probability": STAGE_DEFAULT_PROBABILITY["New"],
                "close_date": ref_today + timedelta(days=60),
                "board_position": 2.0,
            },
            # Qualified (3 - 1 late)
            {
                "organization_id": org_ids[2],
                "contact_id": contact_ids[4],
                "name": "Outpatient Scheduling Portal",
                "stage": "Qualified",
                "value_usd": 42000,
                "probability": STAGE_DEFAULT_PROBABILITY["Qualified"],
                "close_date": ref_today - timedelta(days=6),  # Late
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[4],
                "contact_id": contact_ids[6],
                "name": "SOC2 Compliance Automation",
                "stage": "Qualified",
                "value_usd": 36000,
                "probability": STAGE_DEFAULT_PROBABILITY["Qualified"],
                "close_date": ref_today + timedelta(days=28),
                "board_position": 2.0,
            },
            {
                "organization_id": org_ids[0],
                "contact_id": contact_ids[1],
                "name": "Milwaukee Line Sensor Rollout",
                "stage": "Qualified",
                "value_usd": 31000,
                "probability": STAGE_DEFAULT_PROBABILITY["Qualified"],
                "close_date": ref_today + timedelta(days=35),
                "board_position": 3.0,
            },
            # Proposal (3 - 1 late, 1 custom probability 60%)
            {
                "organization_id": org_ids[0],
                "contact_id": contact_ids[0],
                "name": "Plant 2 ERP Inventory Module",
                "stage": "Proposal",
                "value_usd": 68000,
                "probability": 60,  # Manual override
                "close_date": ref_today + timedelta(days=18),
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[3],
                "contact_id": contact_ids[5],
                "name": "Austin Microgrid Monitoring",
                "stage": "Proposal",
                "value_usd": 54000,
                "probability": STAGE_DEFAULT_PROBABILITY["Proposal"],
                "close_date": ref_today - timedelta(days=11),  # Late
                "board_position": 2.0,
            },
            {
                "organization_id": org_ids[4],
                "contact_id": contact_ids[6],
                "name": "Enterprise SSO & Audit Suite",
                "stage": "Proposal",
                "value_usd": 29500,
                "probability": STAGE_DEFAULT_PROBABILITY["Proposal"],
                "close_date": ref_today + timedelta(days=24),
                "board_position": 3.0,
            },
            # Negotiation (2 - 1 late)
            {
                "organization_id": org_ids[1],
                "contact_id": contact_ids[2],
                "name": "Fleet Dispatch Annual Contract",
                "stage": "Negotiation",
                "value_usd": 75000,
                "probability": STAGE_DEFAULT_PROBABILITY["Negotiation"],
                "close_date": ref_today + timedelta(days=9),
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[5],
                "contact_id": contact_ids[8],
                "name": "Group Procurement Hub",
                "stage": "Negotiation",
                "value_usd": 47000,
                "probability": STAGE_DEFAULT_PROBABILITY["Negotiation"],
                "close_date": ref_today - timedelta(days=3),  # Late
                "board_position": 2.0,
            },
            # Won (4 across trailing months)
            {
                "organization_id": org_ids[0],
                "contact_id": contact_ids[0],
                "name": "Northstar Core CRM License",
                "stage": "Won",
                "value_usd": 52000,
                "probability": 100,
                "close_date": _shift_month_date(ref_today, -8, 14),
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[3],
                "contact_id": contact_ids[5],
                "name": "Solstice Field Ops Tablet Sync",
                "stage": "Won",
                "value_usd": 38000,
                "probability": 100,
                "close_date": _shift_month_date(ref_today, -5, 21),
                "board_position": 2.0,
            },
            {
                "organization_id": org_ids[1],
                "contact_id": contact_ids[2],
                "name": "Harborline Dock Scheduling",
                "stage": "Won",
                "value_usd": 61000,
                "probability": 100,
                "close_date": _shift_month_date(ref_today, -2, 11),
                "board_position": 3.0,
            },
            {
                "organization_id": org_ids[5],
                "contact_id": contact_ids[8],
                "name": "Alder & Pine Billing Migration",
                "stage": "Won",
                "value_usd": 44500,
                "probability": 100,
                "close_date": _shift_month_date(ref_today, 0, min(ref_today.day, 15)),
                "board_position": 4.0,
            },
            # Lost (2)
            {
                "organization_id": org_ids[2],
                "contact_id": contact_ids[4],
                "name": "Legacy EHR Archiver",
                "stage": "Lost",
                "value_usd": 33000,
                "probability": 0,
                "close_date": _shift_month_date(ref_today, -4, 19),
                "board_position": 1.0,
            },
            {
                "organization_id": org_ids[4],
                "contact_id": None,
                "name": "DevOps Metrics Add-On",
                "stage": "Lost",
                "value_usd": 19000,
                "probability": 0,
                "close_date": _shift_month_date(ref_today, -1, 8),
                "board_position": 2.0,
            },
        ]

        deal_ids: list[int] = []
        for spec in deal_specs:
            res = conn.execute(
                deals.insert().values(**spec, created_at=now, updated_at=now)
            )
            deal_ids.append(_inserted_id(res))

        # 24 activities: mix of note, call, email, stage_change;
        # overdue, next-7-days, future, and done
        activity_specs = [
            # Overdue follow-ups (3)
            {
                "type": "call",
                "contact_id": contact_ids[4],
                "deal_id": deal_ids[2],
                "description": (
                    "Confirm HIPAA security questionnaire sign-off with Dr. Kim."
                ),
                "occurred_at": now - timedelta(days=7, hours=2),
                "follow_up_date": ref_today - timedelta(days=3),
                "follow_up_done": False,
            },
            {
                "type": "email",
                "contact_id": contact_ids[5],
                "deal_id": deal_ids[6],
                "description": (
                    "Sent revised Austin Microgrid SLA terms and hardware lead times."
                ),
                "occurred_at": now - timedelta(days=6, hours=4),
                "follow_up_date": ref_today - timedelta(days=2),
                "follow_up_done": False,
            },
            {
                "type": "call",
                "contact_id": contact_ids[9],
                "deal_id": None,
                "description": (
                    "Introductory discovery call with Owen Gallagher on"
                    " mid-market referrals."
                ),
                "occurred_at": now - timedelta(days=5, hours=1),
                "follow_up_date": ref_today - timedelta(days=1),
                "follow_up_done": False,
            },
            # Due today & next 7 days (4)
            {
                "type": "email",
                "contact_id": contact_ids[2],
                "deal_id": deal_ids[8],
                "description": "Share redlined annual MSA with Harborline legal team.",
                "occurred_at": now - timedelta(days=2, hours=3),
                "follow_up_date": ref_today,
                "follow_up_done": False,
            },
            {
                "type": "call",
                "contact_id": contact_ids[0],
                "deal_id": deal_ids[5],
                "description": (
                    "Review Plant 2 warehouse barcode scanner pricing with Elena."
                ),
                "occurred_at": now - timedelta(days=1, hours=5),
                "follow_up_date": ref_today + timedelta(days=2),
                "follow_up_done": False,
            },
            {
                "type": "note",
                "contact_id": contact_ids[8],
                "deal_id": deal_ids[9],
                "description": (
                    "Finance committee meets Thursday to approve final"
                    " procurement terms."
                ),
                "occurred_at": now - timedelta(hours=18),
                "follow_up_date": ref_today + timedelta(days=4),
                "follow_up_done": False,
            },
            {
                "type": "email",
                "contact_id": contact_ids[6],
                "deal_id": deal_ids[3],
                "description": "Send SOC2 audit checklist and sandbox credentials.",
                "occurred_at": now - timedelta(hours=8),
                "follow_up_date": ref_today + timedelta(days=6),
                "follow_up_done": False,
            },
            # Future follow-ups (> 7 days) (2)
            {
                "type": "call",
                "contact_id": contact_ids[3],
                "deal_id": deal_ids[0],
                "description": "Schedule on-site cold-storage walk-through in Tacoma.",
                "occurred_at": now - timedelta(days=3),
                "follow_up_date": ref_today + timedelta(days=14),
                "follow_up_done": False,
            },
            {
                "type": "email",
                "contact_id": contact_ids[10],
                "deal_id": None,
                "description": (
                    "Check back with Sora Takahashi after Q2 planning cycle."
                ),
                "occurred_at": now - timedelta(days=4),
                "follow_up_date": ref_today + timedelta(days=21),
                "follow_up_done": False,
            },
            # Completed follow-ups (4)
            {
                "type": "call",
                "contact_id": contact_ids[0],
                "deal_id": deal_ids[10],
                "description": "Completed kickoff call and onboarding handoff.",
                "occurred_at": now - timedelta(days=30),
                "follow_up_date": ref_today - timedelta(days=25),
                "follow_up_done": True,
            },
            {
                "type": "email",
                "contact_id": contact_ids[2],
                "deal_id": deal_ids[12],
                "description": "Delivered signed Dock Scheduling order form.",
                "occurred_at": now - timedelta(days=20),
                "follow_up_date": ref_today - timedelta(days=15),
                "follow_up_done": True,
            },
            {
                "type": "note",
                "contact_id": contact_ids[1],
                "deal_id": deal_ids[4],
                "description": (
                    "Plant controller confirmed Q3 capital budget allocation."
                ),
                "occurred_at": now - timedelta(days=10),
                "follow_up_date": ref_today - timedelta(days=8),
                "follow_up_done": True,
            },
            {
                "type": "call",
                "contact_id": contact_ids[7],
                "deal_id": deal_ids[1],
                "description": "Initial discovery call on front-desk POS pain points.",
                "occurred_at": now - timedelta(days=9),
                "follow_up_date": ref_today - timedelta(days=5),
                "follow_up_done": True,
            },
            # Plain activities without follow-ups (6)
            {
                "type": "note",
                "contact_id": contact_ids[6],
                "deal_id": deal_ids[7],
                "description": (
                    "Engineering team prefers SAML 2.0 with Okta integration."
                ),
                "occurred_at": now - timedelta(days=2, hours=10),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "email",
                "contact_id": None,
                "deal_id": deal_ids[5],
                "description": (
                    "Sent ROI calculator spreadsheet for Plant 2 automation."
                ),
                "occurred_at": now - timedelta(days=3, hours=6),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "call",
                "contact_id": contact_ids[5],
                "deal_id": deal_ids[11],
                "description": (
                    "Quarterly business review — high adoption across field crews."
                ),
                "occurred_at": now - timedelta(days=12),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "note",
                "contact_id": contact_ids[8],
                "deal_id": deal_ids[13],
                "description": (
                    "Invoice #1042 paid in full; customer ready for expansion phase."
                ),
                "occurred_at": now - timedelta(days=14),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "email",
                "contact_id": contact_ids[4],
                "deal_id": deal_ids[14],
                "description": (
                    "Received polite decline; budget deferred to next fiscal year."
                ),
                "occurred_at": now - timedelta(days=35),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "note",
                "contact_id": contact_ids[1],
                "deal_id": None,
                "description": "Met Marcus at Midwest Manufacturing Expo.",
                "occurred_at": now - timedelta(days=16),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            # Stage change history entries (5)
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_ids[5],
                "description": "Moved from Qualified to Proposal",
                "occurred_at": now - timedelta(days=5, hours=3),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_ids[8],
                "description": "Moved from Proposal to Negotiation",
                "occurred_at": now - timedelta(days=2, hours=6),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_ids[9],
                "description": "Moved from Proposal to Negotiation",
                "occurred_at": now - timedelta(days=1, hours=2),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_ids[13],
                "description": "Moved from Negotiation to Won",
                "occurred_at": now - timedelta(days=15),
                "follow_up_date": None,
                "follow_up_done": False,
            },
            {
                "type": "stage_change",
                "contact_id": None,
                "deal_id": deal_ids[14],
                "description": "Moved from Proposal to Lost",
                "occurred_at": now - timedelta(days=36),
                "follow_up_date": None,
                "follow_up_done": False,
            },
        ]

        for spec in activity_specs:
            conn.execute(
                activities.insert().values(**spec, created_at=now, updated_at=now)
            )


def seed_if_empty(engine: Engine, today: date | None = None) -> bool:
    if not _is_db_empty(engine):
        return False
    _insert_sample_data(engine, today=today)
    return True


def reset_and_seed(engine: Engine, today: date | None = None) -> None:
    with engine.begin() as conn:
        conn.execute(delete(activities))
        conn.execute(delete(deals))
        conn.execute(delete(contacts))
        conn.execute(delete(organizations))
    _insert_sample_data(engine, today=today)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed Accountable SQLite database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Wipe existing data and re-seed sample dataset.",
    )
    args = parser.parse_args()

    engine = create_db_engine()
    init_db(engine)
    if args.reset:
        reset_and_seed(engine)
        print("Database reset and seeded with sample data.")
    else:
        seeded = seed_if_empty(engine)
        print(
            "Seeded sample data."
            if seeded
            else "Database already contains data; skipping."
        )


if __name__ == "__main__":
    main()
