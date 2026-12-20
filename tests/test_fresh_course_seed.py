import importlib.util
from pathlib import Path
import sqlite3
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("build_fresh_course_seed",ROOT/"scripts/build_fresh_course_seed.py")
seed=importlib.util.module_from_spec(spec)
spec.loader.exec_module(seed)

def fixture():
    block=lambda content:{"blocks":[{"type":"text","content":content}]}
    return {"problems":[{
        "header":{"quest_id":"fresh-q1","quest_model":{"models":[]}},
        "info":{"hash_tag":["일차방정식"],"difficulty_tier":1,"difficulty_score":500},
        "data":{"quest_title":block("3x−7=8. x의 값은? 어떤 조건도 덧붙이지 않는다."),
                "quest_answer":block("5"),"quest_options":["2","3","4","5","6"],"choice_answer_index":3},
        "solves":[{"flow":block("7을 더하고 3으로 나누면 x=5.")}]
    }],"courses":[{
        "id":"fresh-course","title":"교사의 새 코스","tags":["일차방정식"],"description":"O'Neil QA",
        "modules":[{"id":"unit-one","type":"problem_solve","title":"일차방정식","problem_ids":["fresh-q1"],"pass_rate":80}]
    }]}

class FreshSeedTests(unittest.TestCase):
    def test_database_roundtrip_and_conflict_never_overwrites(self):
        db=sqlite3.connect(":memory:")
        db.executescript((ROOT/"deploy/d1/migrations/0001_baseline.sql").read_text())
        sql,n,c=seed.plan(fixture())
        self.assertEqual((n,c),(1,1))
        db.executescript("\n".join(sql))
        self.assertEqual(db.execute("select quality_status from problem_payload").fetchone(),("quarantined",))
        self.assertEqual(db.execute("select description,is_public from course_v2").fetchone(),("O'Neil QA",0))
        db.execute("update course_v2 set is_public=1, description='approved revision'")
        db.executescript("\n".join(sql))
        self.assertEqual(db.execute("select description,is_public from course_v2").fetchone(),("approved revision",1))
        self.assertEqual(db.execute("select count(*) from users").fetchone(),(0,))
    def test_incomplete_course_and_duplicate_ids_fail_before_any_sql(self):
        for missing in (["missing"],["fresh-q1","fresh-q1"]):
            bundle=fixture();bundle["courses"][0]["modules"][0]["problem_ids"]=missing
            with self.assertRaisesRegex(ValueError,"duplicate or missing"): seed.plan(bundle)
    def test_duplicate_choices_and_invalid_answer_are_rejected(self):
        for key,value in (("quest_options",["5"]*5),("choice_answer_index",5)):
            bundle=fixture();bundle["problems"][0]["data"][key]=value
            with self.assertRaises(ValueError): seed.plan(bundle)
