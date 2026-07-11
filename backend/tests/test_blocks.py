from tests.conftest import VALID_PASSWORD, _register_user, TestSessionLocal
from app.models.models import Block


def _create_page(client, headers, ws_id, title="Test Page") -> int:
    """Helper: create a page and return its ID."""
    r = client.post(f"/workspaces/{ws_id}/pages", json={"title": title}, headers=headers)
    assert r.status_code == 201
    return r.json()["id"]


def _create_block(client, headers, page_id, block_type="text", content="Hello", order=None) -> dict:
    """Helper: create a block and return the response JSON."""
    payload = {
        "type": block_type,
        "content": content,
        "page_id": page_id,
    }
    if order is not None:
        payload["order"] = order
    r = client.post(f"/pages/{page_id}/blocks", json=payload, headers=headers)
    assert r.status_code == 201
    return r.json()


# ── POST /pages/{page_id}/blocks ───────────────────────────────────────

class TestCreateBlock:
    def test_create_text_block(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.post(f"/pages/{pid}/blocks", json={
            "type": "text", "content": "Hello world", "page_id": pid,
        }, headers=auth_headers)
        assert r.status_code == 201
        data = r.json()
        assert data["type"] == "text"
        assert data["content"] == "Hello world"
        assert data["page_id"] == pid

    def test_create_heading1_block(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.post(f"/pages/{pid}/blocks", json={
            "type": "heading1", "content": "Title", "page_id": pid,
        }, headers=auth_headers)
        assert r.status_code == 201
        assert r.json()["type"] == "heading1"

    def test_create_todo_block(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.post(f"/pages/{pid}/blocks", json={
            "type": "todo", "content": "Buy milk", "checked": True, "page_id": pid,
        }, headers=auth_headers)
        assert r.status_code == 201
        assert r.json()["checked"] is True

    def test_create_code_block(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.post(f"/pages/{pid}/blocks", json={
            "type": "code", "content": "print('hi')", "meta": "python", "page_id": pid,
        }, headers=auth_headers)
        assert r.status_code == 201
        assert r.json()["type"] == "code"
        assert r.json()["meta"] == "python"

    def test_create_block_page_not_found(self, client, auth_headers):
        r = client.post("/pages/99999/blocks", json={
            "type": "text", "content": "X", "page_id": 99999,
        }, headers=auth_headers)
        assert r.status_code == 404

    def test_create_block_requires_auth(self, client, test_workspace, test_user):
        ws_id = test_workspace["id"]
        pid = _create_page(client, {"Authorization": f"Bearer {test_user['token']}"}, ws_id)
        r = client.post(f"/pages/{pid}/blocks", json={
            "type": "text", "content": "X", "page_id": pid,
        })
        assert r.status_code == 403

    def test_block_order_from_schema_default(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b1 = _create_block(client, auth_headers, pid, content="First")
        b2 = _create_block(client, auth_headers, pid, content="Second")
        # BlockCreate schema defaults order to 0, so both get order=0
        assert b1["order"] == 0
        assert b2["order"] == 0


# ── GET /pages/{page_id}/blocks/reorder ────────────────────────────────

class TestGetBlocksOrdered:
    def test_get_blocks_in_order(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        _create_block(client, auth_headers, pid, content="A", order=2)
        _create_block(client, auth_headers, pid, content="B", order=0)
        _create_block(client, auth_headers, pid, content="C", order=1)

        r = client.get(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder", headers=auth_headers)
        assert r.status_code == 200
        blocks = r.json()
        contents = [b["content"] for b in blocks]
        assert contents == ["B", "C", "A"]

    def test_get_blocks_empty_page(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.get(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder", headers=auth_headers)
        assert r.status_code == 200
        assert r.json() == []


# ── PATCH /pages/{page_id}/blocks/{block_id} ──────────────────────────

class TestUpdateBlock:
    def test_update_content(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b = _create_block(client, auth_headers, pid, content="Old")
        r = client.patch(f"/pages/{pid}/blocks/{b['id']}", json={
            "content": "New",
        }, headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["content"] == "New"

    def test_update_type(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b = _create_block(client, auth_headers, pid, block_type="text")
        r = client.patch(f"/pages/{pid}/blocks/{b['id']}", json={
            "type": "heading1",
        }, headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["type"] == "heading1"

    def test_update_checked(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b = _create_block(client, auth_headers, pid, block_type="todo", content="Task")
        r = client.patch(f"/pages/{pid}/blocks/{b['id']}", json={
            "checked": True,
        }, headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["checked"] is True

    def test_update_block_not_found(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.patch(f"/pages/{pid}/blocks/99999", json={
            "content": "X",
        }, headers=auth_headers)
        assert r.status_code == 404


# ── DELETE /pages/{page_id}/blocks/{block_id} ─────────────────────────

class TestDeleteBlock:
    def test_delete_block(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b = _create_block(client, auth_headers, pid, content="Delete me")
        r = client.delete(f"/pages/{pid}/blocks/{b['id']}", headers=auth_headers)
        assert r.status_code == 204
        # Verify it's gone
        r2 = client.get(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder", headers=auth_headers)
        ids = [blk["id"] for blk in r2.json()]
        assert b["id"] not in ids

    def test_delete_block_not_found(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.delete(f"/pages/{pid}/blocks/99999", headers=auth_headers)
        assert r.status_code == 404


# ── PUT /pages/{page_id}/blocks/reorder ────────────────────────────────

class TestReorderBlocks:
    def test_reorder_blocks(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        b1 = _create_block(client, auth_headers, pid, content="First", order=0)
        b2 = _create_block(client, auth_headers, pid, content="Second", order=1)
        b3 = _create_block(client, auth_headers, pid, content="Third", order=2)

        # Reverse the order
        r = client.put(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder",
                       json=[b3["id"], b1["id"], b2["id"]], headers=auth_headers)
        assert r.status_code == 200

        # Verify new order
        r2 = client.get(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder", headers=auth_headers)
        blocks = r2.json()
        assert blocks[0]["id"] == b3["id"]
        assert blocks[1]["id"] == b1["id"]
        assert blocks[2]["id"] == b2["id"]

    def test_reorder_blocks_not_found_page(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        r = client.put(f"/workspaces/{ws_id}/pages/99999/blocks/reorder",
                       json=[1, 2], headers=auth_headers)
        assert r.status_code == 404

    def test_reorder_empty_list(self, client, auth_headers, test_workspace):
        ws_id = test_workspace["id"]
        pid = _create_page(client, auth_headers, ws_id)
        r = client.put(f"/workspaces/{ws_id}/pages/{pid}/blocks/reorder",
                       json=[], headers=auth_headers)
        assert r.status_code == 200
