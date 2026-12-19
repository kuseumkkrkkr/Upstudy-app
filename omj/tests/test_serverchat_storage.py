"""Run against a temporary SQLite DB or an explicitly selected disposable PostgreSQL."""
import os
import tempfile
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import serverchat as chat


class ChatStorageTest(unittest.TestCase):
    def setUp(self):
        backend = os.getenv("TEST_CHAT_BACKEND", "sqlite")
        if backend == "postgres" and not os.getenv("TEST_DATABASE_URL"):
            self.fail("TEST_DATABASE_URL must point to a disposable database")
        self.enterContext(patch.dict(os.environ, {
            "OMJ_CHAT_BACKEND": backend,
            "DATABASE_URL": os.getenv("TEST_DATABASE_URL", ""),
        }))
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(chat, "DB_PATH", tmp + "/chat.sqlite"))
        self.user = uuid.uuid4().hex
        chat.init()

    def test_history_and_reply_scope(self):
        user = self.user
        chat._append_history(user, "user", "문제")
        chat._append_history(user, "assistant", "풀이")
        self.assertEqual(chat.history_size(user), 2)
        self.assertEqual(chat.load_history(user, 1), [("assistant", "풀이")])
        self.assertEqual(chat.load_history(user + "2"), [])
        chat._store_cached_response(user, "질문", "chat", "답")
        self.assertEqual(chat._get_cached_response(user, "질문", "chat"), "답")
        self.assertIsNone(chat._get_cached_response(user + "2", "질문", "chat"))
        chat._clear_history(user)
        self.assertEqual(chat.history_size(user), 0)

    def test_limits_under_concurrent_requests(self):
        def allowed(check):
            try:
                check(self.user)
                return True
            except chat.ChatRateLimited:
                return False

        with patch.object(chat, "get_user_kv", return_value=None), patch.object(chat, "set_user_kv"), \
             patch.object(chat, "DAILY_CALL_LIMIT", 3), patch.object(chat, "BURST_CALL_LIMIT", 3), \
             ThreadPoolExecutor(max_workers=5) as pool:
            for check in (chat._ensure_daily_allowed, chat._ensure_burst_allowed):
                self.assertEqual(sum(pool.map(allowed, [check] * 10)), 3)
