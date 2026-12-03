from fastapi.testclient import TestClient


def test_delete_impacts_and_cascades(client: TestClient) -> None:
    # Create an isolated org, contact, deals, and activities to test exact counts
    org = client.post("/api/organizations", json={"name": "Cascade Test Org"}).json()
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Cascade Contact",
            "status": "qualified",
            "organization_id": org["id"],
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Cascade Deal",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "stage": "Proposal",
            "value_usd": 15000,
        },
    ).json()

    # Activity on both contact & deal, activity on contact only, activity on deal only
    act_both = client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "deal_id": deal["id"],
            "description": "Shared call",
        },
    ).json()
    client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Contact only",
        },
    )
    act_deal_only = client.post(
        "/api/activities",
        json={"type": "email", "deal_id": deal["id"], "description": "Deal only"},
    ).json()

    # Contact delete impact: 1 deal unlinked,
    # 2 activities deleted (shared + contact-only)
    c_impact = client.get(f"/api/contacts/{contact['id']}/delete-impact").json()
    assert c_impact == {"deals_unlinked_count": 1, "activities_count": 2}

    # Delete contact -> deal stays, contact_id cleared, deal-only activity preserved
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 200
    deal_after = client.get(f"/api/deals/{deal['id']}").json()
    assert deal_after["contact_id"] is None
    timeline_ids = [a["id"] for a in deal_after["timeline"]]
    assert act_deal_only["id"] in timeline_ids
    assert act_both["id"] not in timeline_ids

    # Deal delete impact: 1 activity
    d_impact = client.get(f"/api/deals/{deal['id']}/delete-impact").json()
    assert d_impact == {"activities_count": 1}

    # Create another contact & deal under org to test org cascade
    contact2 = client.post(
        "/api/contacts",
        json={"name": "Second Contact", "status": "lead", "organization_id": org["id"]},
    ).json()
    client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact2["id"],
            "description": "Org cascade act",
        },
    )

    org_impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert org_impact == {"contacts_count": 1, "deals_count": 1, "activities_count": 2}

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 200
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert client.get(f"/api/contacts/{contact2['id']}").status_code == 404
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_timeline_rollups_no_duplicates_and_sorted(client: TestClient) -> None:
    orgs = client.get("/api/organizations").json()
    org_id = orgs[0]["id"]
    org_detail = client.get(f"/api/organizations/{org_id}").json()
    contact_id = org_detail["contacts"][0]["id"]
    deal_id = org_detail["deals"][0]["id"]

    # Log an activity linked to both contact and deal
    created = client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": contact_id,
            "deal_id": deal_id,
            "description": "Newest rolled-up email",
            "occurred_at": "2030-01-01T12:00:00",
        },
    ).json()

    contact_timeline = client.get(f"/api/contacts/{contact_id}").json()["timeline"]
    org_timeline = client.get(f"/api/organizations/{org_id}").json()["timeline"]

    # Appears first (newest) and exactly once
    assert contact_timeline[0]["id"] == created["id"]
    assert [a["id"] for a in contact_timeline].count(created["id"]) == 1
    assert org_timeline[0]["id"] == created["id"]
    assert [a["id"] for a in org_timeline].count(created["id"]) == 1


def test_dashboard_metrics_and_mark_done(client: TestClient) -> None:
    deals = client.get("/api/deals").json()["deals"]
    open_deals = [d for d in deals if d["stage"] not in ("Won", "Lost")]
    expected_open_pipeline = sum(d["value_usd"] for d in open_deals)
    expected_weighted = round(
        sum(d["value_usd"] * d["probability"] / 100.0 for d in open_deals)
    )

    dash = client.get("/api/dashboard?today=2026-12-01").json()
    assert dash["kpis"]["open_pipeline_usd"] == expected_open_pipeline
    assert dash["kpis"]["expected_revenue_usd"] == expected_weighted
    assert dash["kpis"]["open_deals_count"] == len(open_deals)
    assert len(dash["monthly_won_series"]) == 12
    assert [f["stage"] for f in dash["pipeline_funnel"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]

    # Mark first follow-up done and verify it disappears from dashboard queue
    follow_ups = dash["follow_ups"]
    assert len(follow_ups) > 0
    first_id = follow_ups[0]["id"]
    patch_res = client.patch(
        f"/api/activities/{first_id}/follow-up",
        json={"follow_up_done": True},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["follow_up_done"] is True

    dash_after = client.get("/api/dashboard?today=2026-12-01").json()
    assert all(f["id"] != first_id for f in dash_after["follow_ups"])


def test_delete_organization_unlinks_external_deals_and_target_position(
    client: TestClient,
) -> None:
    org_a = client.post("/api/organizations", json={"name": "Org A"}).json()
    org_b = client.post("/api/organizations", json={"name": "Org B"}).json()
    contact_a = client.post(
        "/api/contacts",
        json={"name": "Contact A", "status": "lead", "organization_id": org_a["id"]},
    ).json()
    deal_b = client.post(
        "/api/deals",
        json={
            "name": "Deal B",
            "organization_id": org_b["id"],
            "contact_id": contact_a["id"],
            "stage": "New",
            "value_usd": 5000,
            "target_position": 0,
        },
    ).json()

    board = client.get("/api/deals?view=board").json()["deals"]
    new_stage_ids = [d["id"] for d in board if d["stage"] == "New"]
    assert new_stage_ids[0] == deal_b["id"]

    del_res = client.delete(f"/api/organizations/{org_a['id']}")
    assert del_res.status_code == 200
    deal_b_after = client.get(f"/api/deals/{deal_b['id']}").json()
    assert deal_b_after["contact_id"] is None
