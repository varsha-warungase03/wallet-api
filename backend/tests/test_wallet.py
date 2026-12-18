from fastapi.testclient import TestClient


def client_for(tmp_path, monkeypatch):
    import app.main as wallet
    monkeypatch.setattr(wallet, "DB_PATH", tmp_path / "test-wallet.db")
    return TestClient(wallet.app)


def create_account(client):
    response = client.post("/accounts")
    assert response.status_code == 201
    return response.json()


def balance(client, account_id):
    response = client.get(f"/accounts/{account_id}/balance")
    assert response.status_code == 200
    return response.json()["balance_paise"]


def test_account_creation_returns_unique_zero_balance_wallet(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        first = create_account(client)
        second = create_account(client)
        assert first["account_id"] != second["account_id"]
        assert first["balance_paise"] == 0
        assert second["balance_paise"] == 0
        assert len(client.get("/accounts").json()) == 2


def test_deposit_adds_paise_and_returns_updated_balance(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        account_id = create_account(client)["account_id"]
        response = client.post(f"/accounts/{account_id}/deposit", json={"amount_paise": 2500})
        assert response.status_code == 200
        assert response.json() == {"account_id": account_id, "balance_paise": 2500}
        assert balance(client, account_id) == 2500


def test_successful_transfer_updates_both_balances(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        source = create_account(client)["account_id"]
        destination = create_account(client)["account_id"]
        assert client.post(f"/accounts/{source}/deposit", json={"amount_paise": 2500}).status_code == 200
        response = client.post("/transfers", json={
            "source_account_id": source,
            "destination_account_id": destination,
            "amount_paise": 900,
        })
        assert response.status_code == 200
        assert balance(client, source) == 1600
        assert balance(client, destination) == 900


def test_insufficient_funds_transfer_is_rejected_without_balance_changes(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        source = create_account(client)["account_id"]
        destination = create_account(client)["account_id"]
        response = client.post("/transfers", json={
            "source_account_id": source,
            "destination_account_id": destination,
            "amount_paise": 1,
        })
        assert response.status_code == 409
        assert response.json()["detail"] == "Insufficient funds"
        assert balance(client, source) == 0
        assert balance(client, destination) == 0


def test_invalid_amounts_are_rejected(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        account_id = create_account(client)["account_id"]
        for amount in (0, -5, 1.25):
            assert client.post(f"/accounts/{account_id}/deposit", json={"amount_paise": amount}).status_code == 422
            assert client.post("/transfers", json={
                "source_account_id": account_id,
                "destination_account_id": "other",
                "amount_paise": amount,
            }).status_code == 422
        assert balance(client, account_id) == 0


def test_missing_accounts_return_not_found(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        account_id = create_account(client)["account_id"]
        assert client.post(f"/accounts/missing/deposit", json={"amount_paise": 1}).status_code == 404
        assert client.post("/transfers", json={
            "source_account_id": "missing",
            "destination_account_id": account_id,
            "amount_paise": 1,
        }).status_code == 404
        assert client.post("/transfers", json={
            "source_account_id": account_id,
            "destination_account_id": "missing",
            "amount_paise": 1,
        }).status_code == 404
        assert client.get("/accounts/missing/balance").status_code == 404
        assert balance(client, account_id) == 0


def test_transfer_to_same_account_is_rejected(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        account_id = create_account(client)["account_id"]
        response = client.post("/transfers", json={
            "source_account_id": account_id,
            "destination_account_id": account_id,
            "amount_paise": 1,
        })
        assert response.status_code == 400
        assert balance(client, account_id) == 0


def test_vite_5174_origin_can_call_api(tmp_path, monkeypatch):
    client = client_for(tmp_path, monkeypatch)
    with client:
        response = client.options("/accounts", headers={
            "Origin": "http://127.0.0.1:5174",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        })
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:5174"
