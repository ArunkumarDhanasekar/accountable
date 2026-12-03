from fastapi.testclient import TestClient


def test_deal_stage_probability_auto_close_date_and_stage_change_entry(
    client: TestClient,
) -> None:
    org_id = client.get("/api/organizations").json()[0]["id"]

    # Create deal in Proposal without explicit probability -> defaults to 50%
    created = client.post(
        "/api/deals",
        json={
            "name": "Custom Deal",
            "organization_id": org_id,
            "stage": "Proposal",
            "value_usd": 20000,
            "close_date": "2026-12-30",
            "today": "2026-12-01",
        },
    ).json()
    assert created["probability"] == 50

    # Edit probability without changing stage -> custom probability preserved
    updated_prob = client.put(
        f"/api/deals/{created['id']}",
        json={
            "name": "Custom Deal",
            "organization_id": org_id,
            "stage": "Proposal",
            "value_usd": 20000,
            "probability": 65,
            "close_date": "2026-12-30",
            "today": "2026-12-01",
        },
    ).json()
    assert updated_prob["probability"] == 65

    # Change stage to Negotiation -> resets probability to 75% and logs stage_change
    moved_neg = client.put(
        f"/api/deals/{created['id']}",
        json={
            "name": "Custom Deal",
            "organization_id": org_id,
            "stage": "Negotiation",
            "value_usd": 20000,
            "probability": 65,
            "close_date": "2026-12-30",
            "today": "2026-12-01",
        },
    ).json()
    assert moved_neg["probability"] == 75

    # Move to Won when close_date > today -> auto sets close_date = today
    moved_won = client.post(
        f"/api/deals/{created['id']}/move",
        json={"stage": "Won", "target_index": 0, "today": "2026-12-01"},
    ).json()["deal"]
    assert moved_won["probability"] == 100
    assert moved_won["close_date"] == "2026-12-01"

    # Past close_date is preserved when moving to Lost
    past_deal = client.post(
        "/api/deals",
        json={
            "name": "Past Date Deal",
            "organization_id": org_id,
            "stage": "Qualified",
            "value_usd": 5000,
            "close_date": "2026-10-15",
            "today": "2026-12-01",
        },
    ).json()
    lost_deal = client.post(
        f"/api/deals/{past_deal['id']}/move",
        json={"stage": "Lost", "target_index": 0, "today": "2026-12-01"},
    ).json()["deal"]
    assert lost_deal["probability"] == 0
    assert lost_deal["close_date"] == "2026-10-15"

    # Verify stage_change entries on deal timeline and that editing them returns 422
    detail = client.get(f"/api/deals/{created['id']}").json()
    stage_entries = [a for a in detail["timeline"] if a["type"] == "stage_change"]
    descriptions = [a["description"] for a in stage_entries]
    assert "Moved from Negotiation to Won" in descriptions
    assert "Moved from Proposal to Negotiation" in descriptions

    edit_stage_res = client.put(
        f"/api/activities/{stage_entries[0]['id']}",
        json={"type": "note", "deal_id": created["id"], "description": "Tampered"},
    )
    assert edit_stage_res.status_code == 422


def test_board_ordering_cross_and_intra_column(client: TestClient) -> None:
    board = client.get("/api/deals?view=board").json()["deals"]
    qualified_ids = [d["id"] for d in board if d["stage"] == "Qualified"]
    assert len(qualified_ids) == 3

    # Intra-column: move last Qualified deal to index 0
    last_id = qualified_ids[-1]
    res = client.post(
        f"/api/deals/{last_id}/move",
        json={"stage": "Qualified", "target_index": 0, "today": "2026-12-01"},
    )
    assert res.status_code == 200

    board_after_intra = client.get("/api/deals?view=board").json()["deals"]
    qualified_after = [d["id"] for d in board_after_intra if d["stage"] == "Qualified"]
    assert qualified_after[0] == last_id
    assert qualified_after == [last_id, qualified_ids[0], qualified_ids[1]]

    # Cross-column: move a New deal into middle (index 1) of Qualified
    new_ids = [d["id"] for d in board_after_intra if d["stage"] == "New"]
    moved_id = new_ids[0]
    res_cross = client.post(
        f"/api/deals/{moved_id}/move",
        json={"stage": "Qualified", "target_index": 1, "today": "2026-12-01"},
    )
    assert res_cross.status_code == 200

    board_after_cross = client.get("/api/deals?view=board").json()["deals"]
    qualified_final = [d["id"] for d in board_after_cross if d["stage"] == "Qualified"]
    assert qualified_final == [last_id, moved_id, qualified_ids[0], qualified_ids[1]]
