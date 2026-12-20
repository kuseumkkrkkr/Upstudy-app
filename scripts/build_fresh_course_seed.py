"""Build a content-only draft seed for a new D1 database; never connects remotely."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

ID = re.compile(r"^[a-z0-9][a-z0-9_.:-]{0,119}$")
MAX_P = 500
MAX_C = 25

def require(ok, why):
    if not ok:
        raise ValueError(why)

def valid_id(x):
    return isinstance(x, str) and bool(ID.fullmatch(x))

def jsontext(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":"), allow_nan=False)

def quote(value):
    if type(value) is int:
        return str(value)
    require(isinstance(value, str) and "\0" not in value, "invalid SQL text")
    return "'" + value.replace("'", "''") + "'"

def insert(table, columns, row):
    # Conflicting IDs are not an instruction to overwrite reviewed content.
    return f"INSERT INTO {table} ({','.join(columns)}) VALUES ({','.join(map(quote,row))}) ON CONFLICT DO NOTHING;"

def text(x, max_length):
    return isinstance(x,str) and 0 < len(x.strip()) <= max_length and "\0" not in x

def blocks(x):
    return isinstance(x,dict) and isinstance(x.get("blocks"),list) and bool(x["blocks"])

def safe_tags(x):
    return isinstance(x,list) and len(x)<=24 and len(set(map(str,x)))==len(x) and all(text(t,80) for t in x)

def plan(bundle):
    require(isinstance(bundle,dict), "seed must be a JSON object")
    ps=bundle.get("problems"); cs=bundle.get("courses")
    require(isinstance(ps,list) and 1<=len(ps)<=MAX_P,"missing or too many problems")
    require(isinstance(cs,list) and 1<=len(cs)<=MAX_C,"missing or too many courses")
    pid=set(); cid=set(); statements=[]
    for p in ps:
        require(isinstance(p,dict) and set(p)=={"header","info","data","solves"}, "invalid quest shape")
        h=p["header"]; i=p["info"]; d=p["data"]; solves=p["solves"]
        require(all(isinstance(x,dict) for x in (h,i,d)) and isinstance(solves,list) and bool(solves), "invalid quest fields")
        q=h.get("quest_id")
        require(valid_id(q) and q not in pid,"invalid or duplicate problem id")
        require(blocks(d.get("quest_title")) and blocks(d.get("quest_answer")),"missing quest body or exact answer")
        options=d.get("quest_options")
        idx=d.get("choice_answer_index")
        require(isinstance(options,list) and len(options)==5 and len({jsontext(x) for x in options})==5,
                "expected five distinct choices")
        require(type(idx) is int and 0<=idx<5,"expected zero-based answer index")
        tier=i.get("difficulty_tier"); score=i.get("difficulty_score"); tags=i.get("hash_tag")
        require(type(tier) is int and 1<=tier<=5 and type(score) is int and score>=1 and safe_tags(tags),"invalid problem metadata")
        pid.add(q)
        raw=jsontext(p)
        require(len(raw.encode())<=60_000,"problem too large for seed")
        statements.append(insert("problem_payload",
            ["quest_id","difficulty_tier","difficulty_score","quality_status","quality_reasons","tags","payload"],
            [q,tier,score,"quarantined",'["new_content_review_required"]',jsontext(tags),raw]))
    for c in cs:
        require(isinstance(c,dict), "invalid course")
        q=c.get("id"); mods=c.get("modules"); tags=c.get("tags",[]); focus=c.get("focus_tags",[])
        require(valid_id(q) and q not in cid and text(c.get("title"),120), "invalid or duplicate course id/title")
        require(safe_tags(tags) and safe_tags(focus),"invalid course tags")
        require(isinstance(mods,list) and 1<=len(mods)<=20,"invalid course modules")
        mids=set()
        for m in mods:
            require(isinstance(m,dict) and valid_id(m.get("id")) and m["id"] not in mids and
                    m.get("type")=="problem_solve" and text(m.get("title"),120),"invalid or duplicate module")
            ids=m.get("problem_ids"); pass_rate=m.get("pass_rate",80)
            require(isinstance(ids,list) and 1<=len(ids)<=30 and all(valid_id(x) for x in ids) and
                    len(set(ids))==len(ids) and set(ids)<=pid,"duplicate or missing course question referent")
            require(type(pass_rate) is int and 0<=pass_rate<=100,"invalid pass rate")
            mids.add(m["id"])
        cid.add(q)
        description=c.get("description",""); difficulty=c.get("difficulty",""); duration=c.get("duration","")
        require(all(isinstance(x,str) and len(x)<=1600 for x in (description,difficulty,duration)),"invalid course text")
        statements.append(insert("course_v2",
            ["id","title","description","difficulty","duration","tags","focus_tags","modules_json","is_public","is_demo"],
            [q,c["title"],description,difficulty,duration,jsontext(tags),jsontext(focus),jsontext(mods),0,0]))
    return statements, len(pid),len(cid)

def main():
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument("bundle",type=Path); arg.add_argument("--out",type=Path)
    args=arg.parse_args()
    raw = args.bundle.read_bytes()
    require(len(raw)<=8_000_000, "bundle too large")
    statements, np, nc=plan(json.loads(raw))
    if args.out:
        out="-- New content only. Quarantined problems and private courses.\n"+"\n".join(statements)+"\n"
        with args.out.open("x",encoding="utf-8") as fp: fp.write(out)
    print(jsontext({"problems":np,"courses":nc,"source_sha256":hashlib.sha256(raw).hexdigest(),"state":"draft_only"}))
if __name__=="__main__":
    try: main()
    except (OSError,ValueError) as exc: sys.exit(str(exc))
