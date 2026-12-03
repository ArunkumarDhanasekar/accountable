from fastapi.testclient import TestClient


def test_organization_validation_422(client: TestClient) -> None:
    res = client.post(
        "/api/organizations", json={"name": "   ", "website": "not-a-url"}
    )
    assert res.status_code == 422
    body = res.json()
    assert "name" in body["field_errors"]
    assert "website" in body["field_errors"]

    res_ftp = client.post(
        "/api/organizations", json={"name": "Acme", "website": "ftp://acme.com"}
    )
    assert res_ftp.status_code == 422
    assert "website" in res_ftp.json()["field_errors"]


def test_contact_validation_422(client: TestClient) -> None:
    res = client.post(
        "/api/contacts",
        json={"name": "", "status": "vip", "email": "bad-email"},
    )
    assert res.status_code == 422
    errors = res.json()["field_errors"]
    assert "name" in errors
    assert "status" in errors
    assert "email" in errors


def test_deal_validation_422(client: TestClient) -> None:
    org_id = client.get("/api/organizations").json()[0]["id"]

    # Negative value_usd and >100 probability
    res = client.post(
        "/api/deals",
        json={
            "name": "Bad Deal",
            "organization_id": org_id,
            "stage": "New",
            "value_usd": -100,
            "probability": 105,
        },
    )
    assert res.status_code == 422
    errors = res.json()["field_errors"]
    assert "value_usd" in errors
    assert "probability" in errors

    # Decimal value_usd rejected
    res_dec = client.post(
        "/api/deals",
        json={
            "name": "Decimal Deal",
            "organization_id": org_id,
            "stage": "New",
            "value_usd": 1250.5,
            "probability": 10,
        },
    )
    assert res_dec.status_code == 422
    assert "value_usd" in res_dec.json()["field_errors"]

    # Negative probability and invalid stage
    res_stage = client.post(
        "/api/deals",
        json={
            "name": "Stage Deal",
            "organization_id": org_id,
            "stage": "InvalidStage",
            "value_usd": 1000,
            "probability": -1,
        },
    )
    assert res_stage.status_code == 422
    assert "stage" in res_stage.json()["field_errors"]
    assert "probability" in res_stage.json()["field_errors"]


def test_activity_validation_422(client: TestClient) -> None:
    # Missing both contact_id and deal_id
    res = client.post(
        "/api/activities",
        json={"type": "note", "description": "Orphan note"},
    )
    assert res.status_code == 422

    # Invalid type
    res_type = client.post(
        "/api/activities",
        json={"type": "stage_change", "contact_id": 1, "description": "Spoofed"},
    )
    assert res_type.status_code == 422

    # Value exceeding 64-bit SQLite integer returns 422 instead of 500
    org_id = client.get("/api/organizations").json()[0]["id"]
    res_huge = client.post(
        "/api/deals",
        json={
            "name": "Huge Deal",
            "organization_id": org_id,
            "stage": "New",
            "value_usd": 2**63,
            "probability": 10,
        },
    )
    assert res_huge.status_code == 422
    assert "value_usd" in res_huge.json()["field_errors"]

    # Invalid deals view returns structured field_errors
    res_view = client.get("/api/deals?view=invalid")
    assert res_view.status_code == 422
    assert "view" in res_view.json()["field_errors"]
