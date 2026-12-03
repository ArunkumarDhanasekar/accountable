from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import text

from backend.db import create_db_engine, init_db
from backend.seed import reset_and_seed, seed_if_empty


def test_foreign_keys_enabled_and_seed_idempotent(db_path: Path) -> None:
    engine = create_db_engine(str(db_path))
    init_db(engine)

    with engine.connect() as conn:
        fk_enabled = conn.execute(text("PRAGMA foreign_keys")).scalar_one()
        assert fk_enabled == 1

    assert seed_if_empty(engine) is True
    assert seed_if_empty(engine) is False


def test_initial_seed_counts_and_reset(client: TestClient, db_path: Path) -> None:
    orgs = client.get("/api/organizations").json()
    contacts = client.get("/api/contacts").json()
    deals_res = client.get("/api/deals").json()
    dashboard = client.get("/api/dashboard").json()

    assert len(orgs) == 6
    assert len(contacts) == 11
    standalone_leads = [
        c for c in contacts if c["organization_id"] is None and c["status"] == "lead"
    ]
    assert len(standalone_leads) >= 2

    deals = deals_res["deals"]
    assert len(deals) == 16
    assert {d["stage"] for d in deals} == {
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost",
    }
    assert len(dashboard["follow_ups"]) >= 4
    assert len(dashboard["recent_activities"]) == 12

    # Mutate and verify reset restores clean sample data
    res = client.post("/api/organizations", json={"name": "Temporary Corp"})
    assert res.status_code == 201
    assert len(client.get("/api/organizations").json()) == 7

    engine = create_db_engine(str(db_path))
    reset_and_seed(engine)
    assert len(client.get("/api/organizations").json()) == 6
