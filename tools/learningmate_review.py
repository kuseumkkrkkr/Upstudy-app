"""LearningMate 검토 자료를 이 컴퓨터에서만 읽는 임시 서버."""
import hashlib
import json
import os
import re
import secrets
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]
BOOKS = ROOT.parent / "Upstudy-app/docs/advanced-generation-vault/07 Data/교재 원고"
LEDGER = BOOKS / "REMAINING_TEXTBOOKS_CONTENT_COVERAGE.md"
TAGS = ROOT.parent / "Math-textbook/s11_authoring_tool/curriculum_hashtags.md"
DB = ROOT / "data/content/question-bank-v1.sqlite"
TOKEN = os.environ.get("LEARNINGMATE_REVIEW_TOKEN") or secrets.token_urlsafe(24)
V2_ROOT = ROOT.parent / "Math-textbook"
V2_INDEX = ROOT / "build/learningmate-v2-review-20261112.json"

def catalogue():
    """공식 코드와 분류 태그를 중복 없이 읽고 후보 연결을 표시한다."""
    books = {}
    text = LEDGER.read_text(encoding="utf-8-sig")
    for section in re.split(r"^### ", text, flags=re.M)[1:]:
        edition = re.search(r"20(?:15|22)", section.splitlines()[0])
        if not edition:
            continue
        for line in section.splitlines():
            cells = line.split("|")
            if len(cells) < 7 or not line.startswith("| " + chr(96)):
                continue
            code = cells[1].strip().strip(chr(96))
            key = edition.group() + ":" + code
            entry = books.setdefault(key, {"id": key, "label": code, "edition": edition.group(), "description": cells[2].strip(), "files": []})
            entry["files"] = sorted(set(entry["files"] + re.findall(chr(96) + r"([^" + chr(96) + r"]+BookData[^" + chr(96) + r"]*\.json)" + chr(96), cells[3])))
    names = set(re.findall(r"^-\s+#(\S+)\s*$", TAGS.read_text(encoding="utf-8-sig"), re.M))
    questions = {name: [] for name in sorted(names)}
    with sqlite3.connect(DB.as_uri() + "?mode=ro&immutable=1", uri=True) as db:
        for qid, raw in db.execute("SELECT quest_id, hash_tag FROM quest_info"):
            try:
                for tag in json.loads(raw):
                    name = tag.lstrip("#")
                    if name:
                        questions.setdefault(name, []).append(qid)
            except (TypeError, ValueError, AttributeError):
                continue
    return books, questions, names

BOOK_MAP, QUESTION_MAP, STANDARD_TAGS = catalogue()
DB_HASH = hashlib.sha256(DB.read_bytes()).hexdigest()


def v2_catalogue():
    """별도 V2 후보 문항을 태그별로 묶되 스냅샷 문제와 혼합하지 않는다."""
    if not V2_INDEX.is_file():
        return {}, ["V2 인덱스를 아직 만들지 않았습니다."]
    data = json.loads(V2_INDEX.read_text(encoding="utf-8"))
    result = {tag: [] for tag in sorted(STANDARD_TAGS)}
    for record in data.get("records", []):
        for tag in set(record.get("tags", [])):
            if isinstance(tag, str) and tag.strip().lstrip("#"):
                result.setdefault(tag.strip().lstrip("#"), []).append(record)
    return result, data.get("errors", [])


V2_MAP, V2_ERRORS = v2_catalogue()


def readable(value):
    """블록 형태의 문항과 수식을 검토 가능한 문자열로 변환한다."""
    if isinstance(value, str):
        try:
            if value.lstrip().startswith(("{", "[")):
                return readable(json.loads(value))
        except ValueError:
            pass
        return value
    if isinstance(value, list):
        return " ".join(readable(item) for item in value)
    if isinstance(value, dict):
        if "blocks" in value:
            return readable(value["blocks"])
        if "content" in value:
            return readable(value["content"])
        return json.dumps(value, ensure_ascii=False, indent=2)
    return "" if value is None else str(value)


def show_book(payload):
    """원고를 장과 페이지별로 보여주고 체험 데이터는 원형으로 남긴다."""
    lines = []
    for record in payload:
        lines.append("■ " + record["파일"])
        if "오류" in record:
            lines.append("읽기 실패: " + record["오류"])
            continue
        book = record["원고"]
        lines.extend([book.get("title", ""), book.get("subtitle", "")])
        for chapter in book.get("chapters", []):
            lines.append("\n◆ " + str(chapter.get("title", "")))
            for page in chapter.get("pages", []):
                lines.append("\n  ▸ " + str(page.get("title", "")))
                for block in page.get("blocks", []):
                    heading = block.get("title") or block.get("type") or "내용"
                    body = block.get("text") or block.get("content")
                    lines.append("  " + str(heading) + ": " + readable(body))
                    if block.get("activity") is not None:
                        lines.append("  [체험 설정] " + readable(block["activity"]))
        lines.append("\n[원본 전체 데이터]")
        lines.append(json.dumps(book, ensure_ascii=False, indent=2))
    return "\n".join(lines)


HTML = r"""<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LearningMate 로컬 검토</title>
<style>body{font:16px system-ui;margin:0;background:#f4f5f8;color:#202233}header{background:#18243b;color:white;padding:22px 5%}main{max-width:1200px;margin:auto;padding:20px;display:grid;grid-template-columns:minmax(230px,330px) 1fr;gap:20px}section{background:white;border:1px solid #dfe3eb;border-radius:12px;padding:18px}input,select,button{font:inherit;padding:9px;margin:3px;border:1px solid #bbc3d0;border-radius:6px}button{cursor:pointer}#items{height:65vh;overflow:auto}#items button{width:100%;text-align:left;margin:2px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f8;padding:15px;max-height:55vh;overflow:auto}small{color:#586477}header small{color:#d1dceb}@media(max-width:700px){main{display:block}section{margin-bottom:12px}#items{height:30vh}}</style>
<header><h1>LearningMate 자료 검토</h1><small>이 컴퓨터에서만 열리는 검토 도구 · 검토 승인은 이 자료에 대한 확인 기록입니다. 출판과 권리 확인은 별도로 진행됩니다.</small></header>
<main><section><select id="kind"><option value="book">교재 성취기준</option><option value="question">배포용 문제 스냅샷</option><option value="v2">V2 시험문제 후보</option></select><input id="search" placeholder="태그 검색"><p id="count"></p><div id="items"></div></section><section><h2 id="title">태그를 선택하세요</h2><p id="summary"></p><div id="actions" hidden><button id="ok">이 자료 검토 승인</button><button id="hold">보류</button><button id="clear">표시 삭제</button><button id="save">검토 기록 내보내기</button><label>검토 기록 가져오기 <input id="restore" type="file" accept="application/json"></label></div><p id="state"></p><pre id="content"></pre></section></main>
<script>
const token=new URLSearchParams(location.search).get('token'), $=id=>document.getElementById(id); let data, current, selection=0;
const get=async path=>{let r=await fetch(path,{headers:{'X-Review-Token':token}});if(!r.ok)throw Error(await r.text());return r.json()};
function store(){try{return JSON.parse(localStorage.getItem('learningmate-review-v1')||'{}')}catch{return {}}}
function renderList(){let kind=$('kind').value, query=$('search').value.toLowerCase(), all=data[kind], entries=all.filter(x=>x.label.toLowerCase().includes(query)||String(x.description||'').toLowerCase().includes(query));let saved=store(), reviewed=all.filter(x=>saved[kind+':'+x.id]?.status==='reviewed').length;$('count').textContent='전체 '+all.length+'개 · 검토 기록 '+reviewed+'개 · 검색 '+entries.length+'개 (변경 여부는 선택 시 확인)';$('items').replaceChildren();for(const item of entries){let b=document.createElement('button');b.textContent=(item.edition?item.edition+' · ':'')+item.label+' ('+item.count+')'+(item.description==='문제은행 추가 태그'?' · 추가':'');b.onclick=()=>openItem(kind,item);$('items').append(b)}}
async function openItem(kind,item){let request=++selection;current={kind,item};$('title').textContent=(item.edition?item.edition+' · ':'')+item.label;$('summary').textContent=item.description||'';$('content').textContent='불러오는 중…';$('actions').hidden=true;try{let d=await get('/entry?kind='+encodeURIComponent(kind)+'&id='+encodeURIComponent(item.id));if(request!==selection)return;current.fingerprint=d.fingerprint;current.sources=d.sources||[];$('content').textContent=d.text;$('actions').hidden=false;$('ok').disabled=!d.complete;showState()}catch(e){if(request===selection)$('content').textContent='자료를 읽을 수 없습니다: '+e.message}}
function showState(){let v=store()[current.kind+':'+current.item.id];$('state').textContent=v?(v.fingerprint===current.fingerprint?'이 자료의 표시: '+v.status:'자료가 변경되어 이전 표시 확인 필요'):'아직 검토 표시 없음'}
function mark(status){let s=store(), key=current.kind+':'+current.item.id;if(status)s[key]={kind:current.kind,id:current.item.id,status,fingerprint:current.fingerprint,sources:current.sources,at:new Date().toISOString()};else delete s[key];localStorage.setItem('learningmate-review-v1',JSON.stringify(s));showState();renderList()}
$('kind').onchange=()=>{selection++;current=null;$('actions').hidden=true;$('title').textContent='태그를 선택하세요';$('content').textContent='';$('state').textContent='';renderList()};$('search').oninput=renderList;$('ok').onclick=()=>mark('reviewed');$('hold').onclick=()=>mark('hold');$('clear').onclick=()=>mark(null);$('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(store(),null,2)],{type:'application/json'}));a.download='learningmate-review.json';a.click();URL.revokeObjectURL(a.href)};
$('restore').onchange=async event=>{try{const file=event.target.files[0];if(!file||file.size>5000000)throw Error('파일이 없거나 너무 큽니다.');const imported=JSON.parse(await file.text());if(!imported||Array.isArray(imported)||typeof imported!=='object')throw Error('형식이 올바르지 않습니다.');for(const [key,value] of Object.entries(imported)){if(!value||!['book','question','v2'].includes(value.kind)||!['reviewed','hold'].includes(value.status)||typeof value.id!=='string'||key!==value.kind+':'+value.id||!Array.isArray(value.sources)||!/^[a-f0-9]{64}$/.test(value.fingerprint))throw Error('형식이 올바르지 않습니다.')}const saved=store();for(const [key,value] of Object.entries(imported)){if(!saved[key]||(value.at||'')>(saved[key].at||''))saved[key]=value}localStorage.setItem('learningmate-review-v1',JSON.stringify(saved));renderList();if(current)showState();$('state').textContent='기록을 가져왔습니다. 원본 변경 여부는 각 태그를 열어 확인하세요.'}catch(e){$('state').textContent='기록을 가져오지 못했습니다: '+e.message}finally{event.target.value=''}};
get('/catalogue').then(x=>{data=x;renderList()}).catch(e=>$('count').textContent='오류: '+e.message);
</script></html>"""

class Handler(BaseHTTPRequestHandler):
    """로컬 토큰이 일치할 때만 정해진 검토 데이터에 접근한다."""
    def do_GET(self):
        """요청 경로와 토큰을 검사하고 원본은 읽기만 한다."""
        parsed = urlsplit(self.path)
        params = parse_qs(parsed.query)
        if self.headers.get("Host") != "127.0.0.1:8765":
            self.send_error(403); return
        if parsed.path == "/" and params.get("token", [""])[0] == TOKEN:
            self.respond(HTML.encode("utf-8"), "text/html; charset=utf-8"); return
        if self.headers.get("X-Review-Token") != TOKEN:
            self.send_error(403); return
        if parsed.path == "/catalogue":
            result = {"book": [{**v, "count": len(v["files"])} for v in BOOK_MAP.values()], "question": [{"id": k, "label": k, "count": len(v), "description": "표준 태그" if k in STANDARD_TAGS else "문제은행 추가 태그"} for k, v in sorted(QUESTION_MAP.items(), key=lambda item: (item[0] not in STANDARD_TAGS, item[0]))], "v2": [{"id": k, "label": k, "count": len(v), "description": "검수 대기 V2 후보"} for k, v in sorted(V2_MAP.items(), key=lambda item: (item[0] not in STANDARD_TAGS, item[0]))]}
            self.json_response(result); return
        if parsed.path != "/entry":
            self.send_error(404); return
        kind, key = params.get("kind", [""])[0], params.get("id", [""])[0]
        try:
            if kind == "question" and key in QUESTION_MAP:
                ids = QUESTION_MAP[key]
                with sqlite3.connect(DB.as_uri() + "?mode=ro&immutable=1", uri=True) as db:
                    rows = [(db.execute("SELECT quest_title,quest_answer,quest_options FROM quest_data WHERE quest_id=?", (i,)).fetchone(), db.execute("SELECT flow,hint_riddle,answer_riddle FROM solve_step WHERE quest_id=? ORDER BY id", (i,)).fetchall()) for i in ids]
                payload = [{"id": i, "문제": row[0][0], "정답": row[0][1], "선택지": row[0][2], "풀이 단계": row[1]} for i, row in zip(ids, rows) if row[0]]
                lines = []
                for number, item in enumerate(payload, 1):
                    lines.extend([f"문항 {number} · {item['id']}", readable(item["문제"]), "정답: " + readable(item["정답"])])
                    options = readable(item["선택지"])
                    if options:
                        lines.append("선택지: " + options)
                    for step, (flow, hint, answer) in enumerate(item["풀이 단계"], 1):
                        lines.extend([f"  풀이 {step}: " + readable(flow), "  힌트: " + readable(hint), "  해설: " + readable(answer)])
                    lines.append("")
                result = {"fingerprint": DB_HASH, "sources": [{"snapshot_sha256": DB_HASH, "question_ids": ids}], "complete": bool(ids) and len(payload) == len(ids) and all(x["풀이 단계"] for x in payload), "text": "\n".join(lines) if ids else "이 스냅샷에 연결된 문항이 없습니다."}
            elif kind == "v2" and key in V2_MAP:
                records = V2_MAP[key]
                sources = []
                lines = ["V2 후보 원고입니다. 교사·독립 수학 검수 및 공개 승인은 별도입니다.", ""]
                complete = bool(records) and not V2_ERRORS
                for number, record in enumerate(records, 1):
                    name = record["source"]
                    expected = record["sha256"]
                    path = (V2_ROOT / name).resolve()
                    fresh = False
                    try:
                        fresh = path.is_relative_to(V2_ROOT.resolve()) and hashlib.sha256(path.read_bytes()).hexdigest() == expected
                    except OSError:
                        pass
                    complete = complete and fresh
                    sources.append({"file": name, "sha256": expected, "spec_id": record.get("spec_id")})
                    payload = record.get("payload") or {}
                    lines.extend([f"문항 {number} · {record.get('spec_id', '')}",
                                  "현재 파일: " + ("일치" if fresh else "변경 또는 읽기 실패"),
                                  "검수 상태: " + str(record.get("review_status") or "미기록"),
                                  readable(payload.get("quest_title")),
                                  "정답: " + readable(payload.get("quest_answer"))])
                    for step, solution in enumerate(payload.get("solves") or [], 1):
                        if isinstance(solution, dict):
                            lines.extend([f"  풀이 {step}: " + readable(solution.get("flow")),
                                          "  힌트: " + readable(solution.get("hint_riddle")),
                                          "  해설: " + readable(solution.get("answer_riddle"))])
                    lines.append("")
                if V2_ERRORS:
                    lines.insert(0, "일부 V2 원본을 읽지 못해 검토 승인을 잠갔습니다.")
                result = {"fingerprint": hashlib.sha256((key + json.dumps(sources, sort_keys=True, ensure_ascii=False)).encode()).hexdigest(),
                          "sources": sources, "complete": complete, "text": "\n".join(lines) if records else "이 태그에 연결된 V2 후보 본문이 없습니다."}
            elif kind == "book" and key in BOOK_MAP:
                entry = BOOK_MAP[key]; payload = []; fingerprints = []; sources = []
                for name in entry["files"]:
                    path = BOOKS / name
                    if path.parent != BOOKS or not path.is_file():
                        payload.append({"파일": name, "오류": "파일을 찾지 못했습니다"}); continue
                    try:
                        raw = path.read_bytes(); digest = hashlib.sha256(raw).hexdigest(); fingerprints.append(name + ":" + digest); sources.append({"file": name, "sha256": digest})
                        payload.append({"파일": name, "원고": json.loads(raw)})
                    except (OSError, ValueError) as exc:
                        payload.append({"파일": name, "오류": str(exc)})
                result = {"fingerprint": hashlib.sha256((key + "".join(fingerprints)).encode()).hexdigest(), "sources": sources, "complete": bool(entry["files"]) and len(fingerprints) == len(entry["files"]), "text": show_book(payload)}
            else:
                self.send_error(404); return
            self.json_response(result)
        except (OSError, sqlite3.Error) as exc:
            self.send_error(500, str(exc))

    def json_response(self, value):
        """JSON 응답을 UTF-8로 반환한다."""
        self.respond(json.dumps(value, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def respond(self, body, content_type):
        """캐시 없이 정해진 응답을 보낸다."""
        self.send_response(200); self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'")
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Handler)
    print("http://127.0.0.1:8765/?token=" + TOKEN, flush=True)
    server.serve_forever()
