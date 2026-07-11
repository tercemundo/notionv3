import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import StaticPool
from jose import jwt

from app.db.database import Base, get_db
from app.core.config import SECRET_KEY, ALGORITHM
from app.core.security import hash_password, create_access_token
from app.models.models import User, Workspace
from app.api.api import api_router

TEST_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_test_app() -> FastAPI:
    """Create a fresh app instance for tests (avoids main.py startup)."""
    application = FastAPI(title="Notion Clone API - Test")
    application.include_router(api_router)
    application.dependency_overrides[get_db] = override_get_db
    return application


@pytest.fixture(autouse=True)
def setup_database():
    """Create all tables before each test and drop after."""
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture()
def db_session() -> Session:
    """Provide a test DB session."""
    session = TestSessionLocal()
    yield session
    session.close()


@pytest.fixture()
def client() -> TestClient:
    """FastAPI TestClient with the DB dependency overridden."""
    app = create_test_app()
    return TestClient(app, raise_server_exceptions=False)


def _register_user(client: TestClient, email: str, password: str, first_name: str, last_name: str) -> dict:
    """Register a user and return the response JSON."""
    resp = client.post("/auth/register", json={
        "email": email,
        "password": password,
        "first_name": first_name,
        "last_name": last_name,
    })
    assert resp.status_code == 200, f"Register failed: {resp.text}"
    return resp.json()


def _login_user(client: TestClient, email: str, password: str) -> dict:
    """Login and return the response JSON."""
    resp = client.post("/auth/login", data={"email": email, "password": password})
    assert resp.status_code == 200, f"Login failed: {resp.text}"
    return resp.json()


VALID_PASSWORD = "Test12345."


@pytest.fixture()
def test_user(client: TestClient) -> dict:
    """Register an admin user (first user is admin) and return {token, user, workspace_id}."""
    data = _register_user(client, "admin@test.com", VALID_PASSWORD, "Admin", "User")
    token = data["access_token"]
    user = data["user"]
    db = TestSessionLocal()
    ws = db.query(Workspace).filter(Workspace.user_id == user["id"]).first()
    db.close()
    return {"token": token, "user": user, "workspace_id": ws.id}


@pytest.fixture()
def editor_user(client: TestClient) -> dict:
    """Register an editor user and return {token, user, workspace_id}."""
    data = _register_user(client, "editor@test.com", VALID_PASSWORD, "Editor", "Person")
    token = data["access_token"]
    user = data["user"]
    db = TestSessionLocal()
    ws = db.query(Workspace).filter(Workspace.user_id == user["id"]).first()
    db.close()
    return {"token": token, "user": user, "workspace_id": ws.id}


@pytest.fixture()
def test_workspace(client: TestClient, test_user: dict) -> dict:
    """Alias for the admin user's workspace."""
    return {"id": test_user["workspace_id"]}


@pytest.fixture()
def auth_headers(test_user: dict) -> dict:
    """Authorization headers for the admin user."""
    return {"Authorization": f"Bearer {test_user['token']}"}


@pytest.fixture()
def editor_headers(editor_user: dict) -> dict:
    """Authorization headers for the editor user."""
    return {"Authorization": f"Bearer {editor_user['token']}"}
