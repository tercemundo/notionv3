from jose import jwt
from tests.conftest import VALID_PASSWORD, _register_user, _login_user, TestSessionLocal
from app.models.models import User, Workspace
from app.core.config import SECRET_KEY, ALGORITHM


# ── POST /auth/register ────────────────────────────────────────────────

class TestRegister:
    def test_register_success(self, client):
        resp = client.post("/auth/register", json={
            "email": "new@test.com",
            "password": VALID_PASSWORD,
            "first_name": "New",
            "last_name": "User",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["user"]["email"] == "new@test.com"
        assert data["user"]["first_name"] == "New"
        assert data["user"]["last_name"] == "User"

    def test_register_first_user_is_admin(self, client):
        resp = client.post("/auth/register", json={
            "email": "first@test.com",
            "password": VALID_PASSWORD,
            "first_name": "First",
            "last_name": "Admin",
        })
        assert resp.status_code == 200
        assert resp.json()["user"]["role"] == "admin"

    def test_register_second_user_is_editor(self, client):
        _register_user(client, "first@test.com", VALID_PASSWORD, "A", "B")
        resp = client.post("/auth/register", json={
            "email": "second@test.com",
            "password": VALID_PASSWORD,
            "first_name": "Second",
            "last_name": "Editor",
        })
        assert resp.status_code == 200
        assert resp.json()["user"]["role"] == "editor"

    def test_register_duplicate_email(self, client):
        _register_user(client, "dup@test.com", VALID_PASSWORD, "A", "B")
        resp = client.post("/auth/register", json={
            "email": "dup@test.com",
            "password": VALID_PASSWORD,
            "first_name": "C",
            "last_name": "D",
        })
        assert resp.status_code == 400
        assert "already registered" in resp.json()["detail"]

    def test_register_creates_workspace(self, client):
        data = _register_user(client, "ws@test.com", VALID_PASSWORD, "W", "S")
        user_id = data["user"]["id"]
        db = TestSessionLocal()
        ws = db.query(Workspace).filter(Workspace.user_id == user_id).first()
        db.close()
        assert ws is not None
        assert ws.name == "W S's Workspace"

    def test_register_weak_password_no_dot(self, client):
        resp = client.post("/auth/register", json={
            "email": "weak@test.com",
            "password": "NoDot12345",
            "first_name": "W",
            "last_name": "E",
        })
        assert resp.status_code == 422

    def test_register_weak_password_too_short(self, client):
        resp = client.post("/auth/register", json={
            "email": "short@test.com",
            "password": "Aa.1",
            "first_name": "S",
            "last_name": "H",
        })
        assert resp.status_code == 422

    def test_register_weak_password_not_enough_digits(self, client):
        resp = client.post("/auth/register", json={
            "email": "nodigit@test.com",
            "password": "Abcdefgh.",
            "first_name": "N",
            "last_name": "D",
        })
        assert resp.status_code == 422


# ── POST /auth/login ───────────────────────────────────────────────────

class TestLogin:
    def test_login_success(self, client):
        _register_user(client, "login@test.com", VALID_PASSWORD, "L", "G")
        resp = client.post("/auth/login", data={
            "email": "login@test.com",
            "password": VALID_PASSWORD,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["user"]["email"] == "login@test.com"

    def test_login_wrong_password(self, client):
        _register_user(client, "login2@test.com", VALID_PASSWORD, "L", "G")
        resp = client.post("/auth/login", data={
            "email": "login2@test.com",
            "password": "Wrong12345.",
        })
        assert resp.status_code == 401
        assert "Invalid credentials" in resp.json()["detail"]

    def test_login_nonexistent_user(self, client):
        resp = client.post("/auth/login", data={
            "email": "noone@test.com",
            "password": VALID_PASSWORD,
        })
        assert resp.status_code == 401

    def test_login_returns_workspace(self, client):
        data = _register_user(client, "wslogin@test.com", VALID_PASSWORD, "W", "L")
        resp = client.post("/auth/login", data={
            "email": "wslogin@test.com",
            "password": VALID_PASSWORD,
        })
        assert resp.status_code == 200
        token = resp.json()["access_token"]
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        assert "workspace_id" in payload


# ── GET /auth/me ───────────────────────────────────────────────────────

class TestGetMe:
    def test_get_me_with_token(self, client, test_user):
        resp = client.get("/auth/me", headers={
            "Authorization": f"Bearer {test_user['token']}"
        })
        assert resp.status_code == 200
        assert resp.json()["email"] == "admin@test.com"

    def test_get_me_without_token(self, client):
        resp = client.get("/auth/me")
        assert resp.status_code == 403  # HTTPBearer returns 403 when no credentials

    def test_get_me_with_invalid_token(self, client):
        resp = client.get("/auth/me", headers={
            "Authorization": "Bearer invalid.token.here"
        })
        assert resp.status_code == 401


# ── POST /auth/login with 2FA ─────────────────────────────────────────

class TestLogin2FA:
    def test_login_2fa_returns_temp_token(self, client, test_user):
        db = TestSessionLocal()
        user = db.query(User).filter(User.email == "admin@test.com").first()
        user.totp_enabled = True
        db.commit()
        db.close()

        resp = client.post("/auth/login", data={
            "email": "admin@test.com",
            "password": VALID_PASSWORD,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data.get("requires_2fa") is True
        assert "temp_token" in data
