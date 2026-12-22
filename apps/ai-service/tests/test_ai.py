from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_semantic_search():
    res = client.post(
        "/search/semantic",
        json={
            "query": "wireless study headphones",
            "documents": [
                {"id": "p1", "text": "SonicCore ANC wireless headphones battery study"},
                {"id": "p2", "text": "Cotton bedsheet pillow set hostel"},
            ],
            "limit": 5,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert len(data["results"]) >= 1
    assert data["results"][0]["id"] == "p1"


def test_trust_lens():
    res = client.post(
        "/reviews/trust-lens",
        json={
            "reviews": [
                {"rating": 5, "title": "Great battery", "comment": "Solid build quality and fast delivery", "verifiedPurchase": True},
                {"rating": 4, "title": "Good value", "comment": "Affordable price and smooth sound", "verifiedPurchase": True},
            ]
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["trustScore"] >= 70
    assert data["verifiedCount"] == 2
