"""Independent, authenticated AIFlow text inference. No calls to other apps."""

import asyncio
import os
import time
from datetime import datetime, timedelta, timezone

import modal

app = modal.App("aiflow-glimmer")
quota = modal.Dict.from_name("aiflow-glimmer-reservations-v1", create_if_missing=True)
image = modal.Image.from_id(os.environ["AIFLOW_IMAGE_ID"]) if modal.is_local() else None
gateway = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi==0.115.14")
model = "Muse-Glimmer-1.5-30B-INT4-Q4_K"
weights = f"/weights/{model}.gguf"


def validate(data):
    if not isinstance(data, dict) or set(data) - {"messages", "model", "max_tokens", "stream"}:
        raise ValueError
    if data.get("model", model) != model or data.get("stream", False) is not False:
        raise ValueError
    messages = data.get("messages")
    limit = data.get("max_tokens", 256)
    if type(limit) is not int or not 1 <= limit <= 384:
        raise ValueError
    if not isinstance(messages, list) or not 1 <= len(messages) <= 7:
        raise ValueError
    for msg in messages:
        if not isinstance(msg, dict) or set(msg) != {"role", "content"}:
            raise ValueError
        if msg["role"] not in ("user", "assistant", "system"):
            raise ValueError
        if not isinstance(msg["content"], str) or not msg["content"].strip():
            raise ValueError
    if messages[-1]["role"] != "user" or sum(len(m["content"].encode()) for m in messages) > 3200:
        raise ValueError
    return {"messages": messages, "max_tokens": limit, "temperature": 0.2, "stream": False}


def completion(payload):
    """Render the text-only subset of Glimmer's recipient-based GGUF template."""
    frames = []
    for msg in payload["messages"]:
        role = msg["role"]
        sender = "assistant to=user" if role == "assistant" else role
        text = msg["content"].replace("<|", "<\u200b|")
        if role == "system":
            text += '\n\n# Valid recipients: "user".'
        frames.append(f"<|start|>{sender}<|message|>{text}<|eot|>")
    # Prefill the final recipient. Generic chat defaults to xhigh and can use
    # the entire short response budget before producing any visible text.
    frames.append("<|start|>assistant to=user<|message|>")
    return {"prompt": "".join(frames), "n_predict": payload["max_tokens"],
            "temperature": payload["temperature"], "stream": False,
            "stop": ["<|eot|>", "<|eom|>", "<|start|>", "<think>"]}


def final_response(result):
    text = (result.get("content") or "").strip()
    if not text or any(marker in text for marker in ("<think>", "</think>", "<|", "assistant to=self")):
        raise ValueError("missing final answer")
    return {"model": model, "choices": [{"message": {"content": text}}]}


DAILY_LIMIT = 8


def reserve(store, now):
    # No automatic retries or refunds. Failed cold starts also spend compute.
    day = now.astimezone(timezone(timedelta(hours=9))).date().isoformat()
    return any(store.put(f"{day}/{i}", True, skip_if_exists=True) for i in range(DAILY_LIMIT))


@app.cls(image=image, gpu="L4", min_containers=0, max_containers=1,
         scaledown_window=2, timeout=90, startup_timeout=100, retries=0)
class Tutor:
    @modal.enter()
    def start(self):
        import shutil
        import subprocess
        import requests

        from pathlib import Path
        binary = shutil.which("llama-server") or shutil.which("/app/llama-server") or next((str(p) for base in ("/opt", "/usr/local", "/llama.cpp", "/root") for p in Path(base).rglob("llama-server") if p.is_file() and os.access(p, os.X_OK)), None)
        if not binary:
            raise RuntimeError("llama-server missing")
        self.url = "http://127.0.0.1:8080"
        env = dict(os.environ)
        env["LD_LIBRARY_PATH"] = os.path.dirname(binary) + ":" + env.get("LD_LIBRARY_PATH","")
        self.process = subprocess.Popen(
            [binary, "-m", weights, "--host", "127.0.0.1", "--port", "8080",
             "-ngl", "99", "-c", "4096", "-np", "1", "--jinja", "--reasoning", "off",
             "--reasoning-budget", "0", "--chat-template-kwargs", '{"enable_thinking":false}'],
            env=env, cwd=os.path.dirname(binary), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        end = time.monotonic() + 80
        while time.monotonic() < end and self.process.poll() is None:
            try:
                if requests.get(self.url + "/health", timeout=1).ok:
                    return
            except requests.RequestException:
                pass
            time.sleep(0.5)
        raise RuntimeError("model startup failed")

    @modal.method()
    def answer(self, payload):
        import requests

        resp = requests.post(self.url + "/completion", json=completion(payload), timeout=72)
        resp.raise_for_status()
        return final_response(resp.json())


@app.function(image=gateway, min_containers=0, max_containers=1,
              scaledown_window=2, timeout=220)
@modal.asgi_app(requires_proxy_auth=True)
def api():
    return create_app()


def create_app():
    from fastapi import FastAPI, HTTPException, Request

    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @web.get("/health")
    def health():
        return {"model": model, "gateway": "ready"}

    @web.post("/v1/chat/completions")
    async def chat(request: Request):
        raw = bytearray()
        async for part in request.stream():
            if len(raw) + len(part) > 16384:
                raise HTTPException(413)
            raw.extend(part)
        import json

        try:
            payload = validate(json.loads(raw))
        except (ValueError, RecursionError):
            raise HTTPException(400)
        if not await asyncio.to_thread(reserve, quota, datetime.now(timezone.utc)):
            raise HTTPException(429, "Daily limit reached")
        try:
            return await Tutor().answer.remote.aio(payload)
        except Exception:
            raise HTTPException(503, "Inference unavailable")

    return web
