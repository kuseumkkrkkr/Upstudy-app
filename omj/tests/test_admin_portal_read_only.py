"""Regression checks for the read-only admin portal and its data authorization."""
from fastapi.testclient import TestClient
import server


def test_login_shell_has_no_records_and_blocks_unauthenticated_list():
    client = TestClient(server.app)
    page = client.get("/admin")
    assert page.status_code == 200
    assert page.headers["cache-control"] == "no-store"
    assert 'id="signin"' in page.text
    assert client.get("/admin/portal.js").status_code == 200
    assert client.get("/admin/codebases.json").status_code == 401


def test_admin_reads_never_delete_or_render_metadata_as_html(monkeypatch):
    seen = []

    def read(*, auto_delete_disabled):
        seen.append(auto_delete_disabled)
        return [{"id": 1, "name": "<b>literal</b>", "status": "disabled"}]

    monkeypatch.setattr(server, "list_codebase_stats", read)
    server.app.dependency_overrides[server._require_admin_payload] = lambda: {"role": "admin"}
    try:
        client = TestClient(server.app)
        page = client.get("/admin/codebases")
        assert page.status_code == 200
        assert "&lt;b&gt;literal&lt;/b&gt;" in page.text
        assert client.get("/admin/codebases.json").json()["codebases"][0]["status"] == "disabled"
        assert seen == [False, False]
    finally:
        server.app.dependency_overrides.pop(server._require_admin_payload, None)


def test_admin_is_disabled_without_server_secret(monkeypatch):
    import pytest
    from fastapi import HTTPException

    monkeypatch.delenv("OMJ_JWT_SECRET", raising=False)
    with pytest.raises(HTTPException) as raised:
        server._require_admin_payload({"role": "admin"})
    assert raised.value.status_code == 503
