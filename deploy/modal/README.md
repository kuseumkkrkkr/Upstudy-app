# AIFlow Glimmer

Separate Modal app for text requests. It never invokes or deploys the Orbit app.
The immutable Python 3.11 image must already contain llama-server and
/weights/Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf. Verify the image ID before use.
Set AIFLOW_IMAGE_ID in the deployment shell and run
`modal deploy -e aiflow aiflow_glimmer.py` from this directory with Modal 1.7.1.

Keep the aiflow environment dedicated to this app. Scope separate preview and
production proxy tokens exclusively to aiflow. Leave main unchanged.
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

## Cloudflare integration

The D1 Worker accepts authenticated POST requests on the existing
`/backend/serverchat/message` and `/backend/ox_quiz/generate` student routes.
Teachers can request a multiple-choice draft from
`/backend/exam-editor/problems/draft`. The draft requires human review and a
manual answer selection before it can enter the existing exam editor. No
model call is made for grading, handwriting, course progress or authentication.

Keep `AIFLOW_AI_ENABLED=false` on both web builds. The narrower
`AIFLOW_MODAL_TEXT=true` build define exposes only these text tools. Keep
it off until the isolated preview returns a valid response. The Worker also
requires `AIFLOW_MODAL=enabled`, `MODAL_ENDPOINT` (the HTTPS root of
the aiflow-glimmer-api Modal web endpoint without a trailing slash), and
the server-only proxy credentials `MODAL_KEY` and `MODAL_SECRET`.
Store these in Worker secrets for the correct stage. Never use a Modal
workspace CLI token as an inference credential. The default without credentials
is disabled. No schema changes are required.

Run `node --test tests/d1_api.test.mjs` at the repository root for the
role, request minimization, disabled-provider and invalid-response tests.
With the CLI authorized, check the workspace spend limit and remaining
free credits before a live test. A real test consumes one of three daily
inference attempts shared by all clients. Do not auto-retry a cold start.
