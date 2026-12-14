from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_critical_fraud_alert_and_pii_masking():
    payload = {
        "transaction_id": "TXN-901",
        "amount": 95000.0,
        "baseline_30d_avg": 10000.0,
        "txns_last_10m": 4,
        "txn_city": "Mumbai",
        "home_city": "Ranchi",
        "hour_ist": 2,
        "account_number": "1234-5678-4821",
        "card_number": "4532-1100-8899-3310",
        "pan_id": "ABCDE1234F",
    }
    res = client.post("/api/explain", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["risk"]["risk_level"] == "CRITICAL"
    assert data["grounding_verified"] is True
    assert data["masked_account"] == "XXXX-XXXX-4821"
    assert "1234-5678-4821" not in data["customer_sms"]
    assert "ABCDE1234F" not in data["l2_analyst_note"]
    assert "[REDACTED-PAN]" in data["l2_analyst_note"]


def test_low_risk_normal_transaction():
    payload = {
        "transaction_id": "TXN-902",
        "amount": 1500.0,
        "baseline_30d_avg": 5000.0,
        "txns_last_10m": 1,
        "txn_city": "Ranchi",
        "home_city": "Ranchi",
        "hour_ist": 14,
        "account_number": "9876-5432-1122",
    }
    res = client.post("/api/explain", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["risk"]["risk_level"] == "LOW"
    assert data["risk"]["triggered_rules"] == []
  
