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



def test_concurrent_cold_requests_build_index_once(monkeypatch):
    """동시 첫 요청이 스냅샷 전체를 반복해서 읽지 않는다."""
    import concurrent.futures
    import sqlite3
    import threading
    from api import question_bank

    real_connect = sqlite3.connect
    count = 0
    lock = threading.Lock()

    def counted_connect(*args, **kwargs):
        nonlocal count
        with lock:
            count += 1
        return real_connect(*args, **kwargs)

    monkeypatch.setattr(question_bank, "_LIBRARY_INDEX", None)
    monkeypatch.setattr(question_bank, "_database_uri",
                        lambda: question_bank._DATABASE.as_uri() + "?mode=ro&immutable=1")
    monkeypatch.setattr(question_bank.sqlite3, "connect", counted_connect)
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        totals = list(pool.map(lambda _: question_bank.library_page("", 0, 1)["total"], range(32)))
    assert totals == [3111] * 32
    assert count == 1



def test_unsupported_answers_require_self_check_instead_of_false_grading(monkeypatch):
    """기호형 정답은 자동 오답을 내지 않고 직접 확인으로 분류한다."""
    import pytest
    from fastapi import HTTPException

    quest = {"header": {"quest_id": "symbolic"},
             "data": {"quest_answer": {"blocks": [{"type": "latex", "content": "x+1"}]},
                      "question_type": "short_answer", "quest_options": []}, "solves": []}
    monkeypatch.setattr(index, "_get_canonical_question", lambda _: quest.copy())
    monkeypatch.setattr(index, "_find_vercel_question", lambda _: quest)
    assert index.get_question_library_item(quest_id="symbolic", _user_id="student")["grading_mode"] == "self_check"
    with pytest.raises(HTTPException) as error:
        index.grade_variant_solve(index.VariantGradeRequest(quest_id="symbolic", user_answer="x+1"), user_id="student")
    assert error.value.status_code == 422
    assert error.value.detail == "unsupported_answer_format"
    assert "grading_mode" not in quest


def test_numeric_and_valid_choice_answers_have_automatic_grading_mode():
    """숫자형과 유효한 객관식은 기존 자동 채점 경로를 유지한다."""
    assert index._question_supports_automatic_grading(
        {"data": {"quest_answer": {"blocks": [{"content": "-12.5"}]}}})
    assert index._question_supports_automatic_grading(
        {"data": {"question_type": "mcq", "quest_options": ["1", "2"],
                  "choice_answer_index": 1}})
    assert not index._question_supports_automatic_grading(
        {"data": {"question_type": "mcq", "quest_options": None,
                  "choice_answer_index": 1}})
