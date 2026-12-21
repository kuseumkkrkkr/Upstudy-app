import os
import unittest
from datetime import datetime, timezone, timedelta
from unittest.mock import patch

with patch.dict(os.environ, AIFLOW_IMAGE_ID="im-0000000000000000000000"):
    import aiflow_glimmer as app


class Store:
    def __init__(self):
        self.keys = set()

    def put(self, key, value, *, skip_if_exists):
        assert skip_if_exists
        if key in self.keys:
            return False
        self.keys.add(key)
        return True


class Tests(unittest.TestCase):
    def test_text_only(self):
        data = {"messages": [{"role": "user", "content": "2x=4를 풀어줘"}]}
        self.assertEqual(app.validate(data)["max_tokens"], 256)
        for change in ({"messages": []}, {"stream": True}, {"model": "other"},
                       {"messages": [{"role": "user", "content": "가"*1100}]},
                       {"messages": [{"role": "user", "content": [{"image_url": "url"}]}]},
                       {"max_tokens": True}, {"max_tokens": 385}, {"tools": []}):
            with self.assertRaises(ValueError):
                app.validate({**data, **change})

    def test_quota(self):
        store = Store()
        now = datetime(2026, 5, 1, 14, 59, tzinfo=timezone.utc)
        self.assertEqual([app.reserve(store, now) for _ in range(5)],
                         [True, True, True, False, False])
        self.assertTrue(app.reserve(store, now + timedelta(minutes=1)))


    def test_gateway(self):
        from fastapi.testclient import TestClient
        from unittest.mock import AsyncMock

        with patch.object(app, "quota", Store()), patch.object(app, "Tutor") as tutor:
            remote = AsyncMock(return_value={"choices": []})
            tutor.return_value.answer.remote.aio = remote
            client = TestClient(app.create_app())
            url = "/v1/chat/completions"
            self.assertEqual(client.get("/health").status_code, 200)
            self.assertEqual(client.post(url, content=b"x"*16385).status_code, 413)
            self.assertEqual(client.post(url, json={}).status_code, 400)
            remote.assert_not_called()
            data = {"messages": [{"role": "user", "content": "2+2"}]}
            self.assertEqual(client.post(url, json=data).status_code, 200)
            remote.side_effect = RuntimeError("sensitive")
            for _ in range(2):
                response = client.post(url, json=data)
                self.assertEqual(response.status_code, 503)
                self.assertNotIn("sensitive", response.text)
            self.assertEqual(client.post(url, json=data).status_code, 429)
            self.assertEqual(remote.await_count, 3)
