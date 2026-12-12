"""
Tests for the pre-deploy auth hardening: rate limiting, the sign-up kill
switch, and input validation on register/login.
"""

import pytest
from fastapi.testclient import TestClient

from Backend.main import app

CREDS = {"email": "user@example.com", "password": "testpassword123"}
WRONG = {"email": "user@example.com", "password": "wrongpassword"}


def register(client, email, password="testpassword123"):
    return client.post("/api/auth/register", json={"email": email, "password": password})


# ---------- rate limiting ----------

def test_login_is_rate_limited(client):
    for _ in range(5):
        assert client.post("/api/auth/login", json=WRONG).status_code == 401
    res = client.post("/api/auth/login", json=WRONG)
    assert res.status_code == 429
    assert "detail" in res.json()
    assert int(res.headers["Retry-After"]) > 0


def test_correct_password_is_also_blocked_while_limited(client):
    # Otherwise a brute-forcer could keep guessing and just watch for the one 200.
    register(client, CREDS["email"])
    for _ in range(5):
        client.post("/api/auth/login", json=WRONG)
    assert client.post("/api/auth/login", json=CREDS).status_code == 429


def test_register_is_rate_limited(client):
    for i in range(3):
        assert register(client, f"user{i}@example.com").status_code == 201
    res = register(client, "user3@example.com")
    assert res.status_code == 429
    assert int(res.headers["Retry-After"]) > 0


def test_limit_is_per_ip(client):
    for _ in range(6):
        client.post("/api/auth/login", json=WRONG)
    assert client.post("/api/auth/login", json=WRONG).status_code == 429

    other_ip = TestClient(app, client=("10.0.0.2", 50000))
    assert other_ip.post("/api/auth/login", json=WRONG).status_code == 401


def test_other_endpoints_are_not_limited(client):
    for _ in range(20):
        assert client.get("/api/health").status_code == 200


# ---------- registration kill switch ----------

def test_registration_can_be_switched_off(client, monkeypatch):
    monkeypatch.setenv("ALLOW_REGISTRATION", "false")
    res = register(client, CREDS["email"])
    assert res.status_code == 403
    assert res.json()["detail"] == "Registration is currently closed."
    # and no account was created behind the scenes
    assert client.post("/api/auth/login", json=CREDS).status_code == 401


def test_switching_registration_off_keeps_existing_users_working(client, monkeypatch):
    register(client, CREDS["email"])
    monkeypatch.setenv("ALLOW_REGISTRATION", "false")
    assert client.post("/api/auth/login", json=CREDS).status_code == 200


def test_registration_is_open_when_switch_is_unset(client, monkeypatch):
    monkeypatch.delenv("ALLOW_REGISTRATION", raising=False)
    assert register(client, CREDS["email"]).status_code == 201


# ---------- email validation ----------

@pytest.mark.parametrize("email", [
    "not-an-email",
    "a@b",
    "@example.com",
    "user@",
    "",
    "user name@example.com",
])
def test_register_rejects_bad_email(client, email):
    assert register(client, email).status_code == 422


def test_register_rejects_overlong_email(client):
    email = f"{'a' * 60}@{'b' * 60}.{'c' * 60}.{'d' * 60}.{'e' * 60}.com"
    assert len(email) > 254
    assert register(client, email).status_code == 422


def test_login_rejects_bad_email_format(client):
    res = client.post("/api/auth/login", json={"email": "not-an-email", "password": "whatever1"})
    assert res.status_code == 422


def test_email_domain_is_normalised_for_register_and_login(client):
    res = register(client, "User@EXAMPLE.com")
    assert res.status_code == 201
    assert res.json()["user"]["email"] == "User@example.com"
    res = client.post(
        "/api/auth/login",
        json={"email": "User@EXAMPLE.COM", "password": "testpassword123"},
    )
    assert res.status_code == 200


# ---------- password length ----------

def test_register_accepts_password_of_exactly_72_bytes(client):
    assert register(client, "a@example.com", "a" * 72).status_code == 201


def test_register_rejects_password_over_72_characters(client):
    assert register(client, "a@example.com", "a" * 73).status_code == 422


def test_register_counts_bytes_not_characters(client):
    # Euro sign is 3 bytes in UTF-8: 24 of them is exactly 72 bytes, 25 is 75.
    assert register(client, "a@example.com", "€" * 24).status_code == 201
    assert register(client, "b@example.com", "€" * 25).status_code == 422


def test_login_rejects_absurdly_long_password(client):
    res = client.post("/api/auth/login", json={"email": CREDS["email"], "password": "a" * 129})
    assert res.status_code == 422
