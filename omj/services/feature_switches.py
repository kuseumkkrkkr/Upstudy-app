"""Backend feature switches for the low-cost release."""
import os
import re

_BLOCKED_PREFIXES=("/serverchat", "/test-chat", "/quests/generate", "/courses/v2/ai")
_AI_ONLY_POSTS={
    "/exam-editor/arrange/ai", "/quests/variants/from-flow-draft",
    "/quests/variants/from-prompt-note", "/quests/variants/convert-mcq",
    "/ox_quiz/generate",
}
_VARIANTS=re.compile(r"^/quests/[^/]+/variants$")

def ai_enabled() -> bool:
    """Old launch profiles are unchanged unless AI is explicitly disabled."""
    return os.getenv("AIFLOW_AI_ENABLED","true").strip().lower() not in {"0","false","no","off"}

def ai_route(path: str,method: str) -> bool:
    path=path.rstrip("/")
    if any(path==root or path.startswith(root+"/") for root in _BLOCKED_PREFIXES):
        return True
    return method=="POST" and (path in _AI_ONLY_POSTS or _VARIANTS.fullmatch(path) is not None)
