"""사전 개방 문제 목록과 인증 경계를 검증한다."""
from fastapi.testclient import TestClient
from api import index


def test_question_library_requires_authentication():
    """인증하지 않은 호출에는 목록을 제공하지 않는다."""
    with TestClient(index.app) as client:
        assert client.get("/quests/library").status_code == 401
        assert client.get("/quests/library/tags").status_code == 401


def test_question_library_paginates_without_answers():
    """실제 스냅샷의 목록·태그·페이지 경계와 정답 비노출을 확인한다."""
    index.app.dependency_overrides[index._current_user] = lambda: "test-student"
    try:
        with TestClient(index.app) as client:
            tags = client.get("/quests/library/tags")
            assert tags.status_code == 200
            item = next(x for x in tags.json()["items"] if x["count"] > 1)
            page = client.get("/quests/library", params={"tag": "#" + item["tag"], "limit": 1})
            assert page.status_code == 200
            data = page.json()
            assert data["total"] == item["count"]
            assert data["next_offset"] == 1
            assert set(data["items"][0]) == {"quest_id", "title", "question_type", "tags"}
            assert item["tag"] in data["items"][0]["tags"]
            nxt = client.get("/quests/library", params={"tag": item["tag"], "offset": 1, "limit": 1}).json()
            assert nxt["items"][0]["quest_id"] != data["items"][0]["quest_id"]
            assert client.get("/quests/library", params={"limit": 51}).status_code == 422
            assert client.get("/quests/library", params={"offset": -1}).status_code == 422
            assert client.get("/quests/library", params={"tag": "없는태그"}).json()["total"] == 0
            assert client.get("/quests/library").json()["total"] == 3111
    finally:
        index.app.dependency_overrides.pop(index._current_user, None)
