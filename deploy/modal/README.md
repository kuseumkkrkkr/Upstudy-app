# AIFlow Glimmer

Separate Modal app for text requests. It never invokes or deploys the Orbit app.
The immutable Python 3.11 image must already contain llama-server and
/weights/Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf. Verify the image ID before use.
Set AIFLOW_IMAGE_ID in the deployment shell and run
`modal deploy aiflow_glimmer.py` from this directory with Modal 1.7.1.

Use server-side Modal-Key and Modal-Secret proxy headers. Never embed them in Flutter.
GET /health checks the CPU gateway only. POST /v1/chat/completions accepts
a messages array of role/content pairs and an optional max_tokens (1–384).
Streaming, tools and image uploads are disabled.

The gateway reserves up to three inference attempts per Korean calendar day across
all callers via atomic dictionary inserts. Failed attempts also use a slot.
This is an application throttle, not a financial limit. Direct authenticated SDK
calls to the class bypass the gateway. Compute credits and workspace limits are
shared with other apps. Do not enable a paid plan or provision a volume.

Local tests use mocked inference and storage. Install modal==1.7.1,
fastapi==0.115.14 and httpx==0.28.1, then run `python -m unittest -v test_glimmer`.
