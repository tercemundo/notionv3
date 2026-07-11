import pytest


class TestTestUserRegistration:
    test_email = "test@notion.com"
    test_password = "Test.12345"
    test_first = "Test"
    test_last = "User"

    def test_register_test_user(self, client):
        resp = client.post("/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "first_name": self.test_first,
            "last_name": self.test_last,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["access_token"]
        user = data["user"]
        assert user["email"] == self.test_email
        assert user["name"] == f"{self.test_first} {self.test_last}"

    def test_register_test_user_creates_workspace(self, client):
        resp = client.post("/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "first_name": self.test_first,
            "last_name": self.test_last,
        })
        assert resp.status_code == 200
        token = resp.json()["access_token"]
        me_resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_resp.status_code == 200
        me = me_resp.json()
        assert me["email"] == self.test_email

    def test_login_test_user(self, client):
        client.post("/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "first_name": self.test_first,
            "last_name": self.test_last,
        })
        resp = client.post("/auth/login", data={
            "email": self.test_email,
            "password": self.test_password,
        })
        assert resp.status_code == 200
        assert resp.json()["access_token"]

    def test_login_wrong_password(self, client):
        client.post("/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "first_name": self.test_first,
            "last_name": self.test_last,
        })
        resp = client.post("/auth/login", data={
            "email": self.test_email,
            "password": "WrongPass",
        })
        assert resp.status_code == 401


class TestCreatePageWithCodeBlocks:
    def test_create_page_and_code_blocks(self, client, auth_headers):
        ws_id = 1
        resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Test Code Page"})
        assert resp.status_code == 201
        page = resp.json()
        assert page["title"] == "Test Code Page"
        assert page["id"]

        page_id = page["id"]

        code_blocks = [
            {"type": "code", "content": "ls -la"},
            {"type": "code", "content": "console.log('hello world')"},
            {"type": "code", "content": "def greet(name):\\n    return f'Hello {name}'"},
        ]

        for block_data in code_blocks:
            resp = client.post(f"/pages/{page_id}/blocks", headers=auth_headers, json=block_data)
            assert resp.status_code == 201
            block = resp.json()
            assert block["type"] == "code"
            assert block["content"] == block_data["content"]

    def test_update_code_block_content(self, client, auth_headers):
        ws_id = 1
        resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Update Code"})
        page_id = resp.json()["id"]

        block_resp = client.post(f"/pages/{page_id}/blocks", headers=auth_headers, json={
            "type": "code", "content": "ls"
        })
        block_id = block_resp.json()["id"]

        update_resp = client.patch(f"/pages/{page_id}/blocks/{block_id}", headers=auth_headers, json={
            "content": "ls -la /home"
        })
        assert update_resp.status_code == 200
        assert update_resp.json()["content"] == "ls -la /home"

    def test_code_block_not_reversed(self, client, auth_headers):
        ws_id = 1
        resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Reverse Test"})
        page_id = resp.json()["id"]

        block_resp = client.post(f"/pages/{page_id}/blocks", headers=auth_headers, json={
            "type": "code", "content": "ls"
        })
        assert block_resp.json()["content"] == "ls"

        block_id = block_resp.json()["id"]
        update_resp = client.patch(f"/pages/{page_id}/blocks/{block_id}", headers=auth_headers, json={
            "content": "ls -l"
        })
        assert update_resp.json()["content"] == "ls -l"


class TestCoverUpload:
    def test_upload_cover_image(self, client, auth_headers):
        import io
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Cover Upload Page"})
        page_id = page_resp.json()["id"]

        fake_image = io.BytesIO(b"fake image content")
        files = {"file": ("test.png", fake_image, "image/png")}
        resp = client.post(f"/workspaces/{ws_id}/pages/{page_id}/cover", headers=auth_headers, files=files)
        assert resp.status_code == 200
        data = resp.json()
        assert data["cover"]
        assert "uploads/" in data["cover"]

    def test_upload_cover_rejects_non_image(self, client, auth_headers):
        import io
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Bad Cover"})
        page_id = page_resp.json()["id"]

        fake_text = io.BytesIO(b"not an image")
        files = {"file": ("test.txt", fake_text, "text/plain")}
        resp = client.post(f"/workspaces/{ws_id}/pages/{page_id}/cover", headers=auth_headers, files=files)
        assert resp.status_code == 400

    def test_update_cover_with_color(self, client, auth_headers):
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Color Cover"})
        page_id = page_resp.json()["id"]

        resp = client.patch(f"/workspaces/{ws_id}/pages/{page_id}", headers=auth_headers, json={
            "cover": "#f87171"
        })
        assert resp.status_code == 200
        assert resp.json()["cover"] == "#f87171"

    def test_delete_cover(self, client, auth_headers):
        import io
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "Delete Cover"})
        page_id = page_resp.json()["id"]

        fake_image = io.BytesIO(b"fake image content")
        files = {"file": ("test.png", fake_image, "image/png")}
        client.post(f"/workspaces/{ws_id}/pages/{page_id}/cover", headers=auth_headers, files=files)

        del_resp = client.delete(f"/workspaces/{ws_id}/pages/{page_id}/cover", headers=auth_headers)
        assert del_resp.status_code == 204

        get_resp = client.get(f"/workspaces/{ws_id}/pages/{page_id}", headers=auth_headers)
        assert get_resp.json()["cover"] is None


class TestBlockFileUpload:
    def test_upload_file_to_block(self, client, auth_headers):
        import io
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "File Block"})
        page_id = page_resp.json()["id"]

        block_resp = client.post(f"/pages/{page_id}/blocks", headers=auth_headers, json={
            "type": "file", "content": ""
        })
        assert block_resp.status_code == 201
        block_id = block_resp.json()["id"]

        fake_file = io.BytesIO(b"file content for block upload")
        files = {"file": ("report.pdf", fake_file, "application/pdf")}
        resp = client.post(f"/pages/{page_id}/blocks/{block_id}/upload", headers=auth_headers, files=files)
        assert resp.status_code == 200
        data = resp.json()
        assert data["content"].startswith("uploads/blocks/")
        assert data["meta"]
        import json
        meta = json.loads(data["meta"])
        assert meta["filename"] == "report.pdf"
        assert meta["size"] == len(b"file content for block upload")

    def test_upload_file_block_updates_content(self, client, auth_headers):
        import io
        ws_id = 1
        page_resp = client.post(f"/workspaces/{ws_id}/pages", headers=auth_headers, json={"title": "File Update"})
        page_id = page_resp.json()["id"]

        block_resp = client.post(f"/pages/{page_id}/blocks", headers=auth_headers, json={
            "type": "file", "content": ""
        })
        block_id = block_resp.json()["id"]

        fake_file = io.BytesIO(b"new content")
        files = {"file": ("data.csv", fake_file, "text/csv")}
        resp = client.post(f"/pages/{page_id}/blocks/{block_id}/upload", headers=auth_headers, files=files)
        assert resp.status_code == 200
        assert "uploads/blocks/" in resp.json()["content"]
        assert resp.json()["type"] == "file"

    def test_upload_file_to_nonexistent_block(self, client, auth_headers):
        import io
        fake_file = io.BytesIO(b"content")
        files = {"file": ("test.txt", fake_file, "text/plain")}
        resp = client.post("/pages/99999/blocks/99999/upload", headers=auth_headers, files=files)
        assert resp.status_code == 404

    def test_upload_requires_auth(self, client):
        import io
        fake_file = io.BytesIO(b"content")
        files = {"file": ("test.txt", fake_file, "text/plain")}
        resp = client.post("/pages/1/blocks/1/upload", files=files)
        assert resp.status_code == 403
