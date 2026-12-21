from pathlib import Path
import json
import sqlite3
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class MathLab(unittest.TestCase):
    def test_self_contained_and_server_content(self):
        with tempfile.TemporaryDirectory() as d:
            content = Path(d) / 'bank.json'
            def pack(*args):
                subprocess.run(['node', 'lab/pack.mjs', *args], cwd=ROOT, check=True)
            pack(d)
            pack('seed', content)
            html = (Path(d) / 'index.html').read_text()
            self.assertNotIn('choice_answer_index', html)
            self.assertNotIn('<script src=', html)
            self.assertNotIn('/*SCRIPT*/', html)
            sql = subprocess.check_output(['python3', 'lab/seed.py', content], cwd=ROOT, text=True)
            db = sqlite3.connect(':memory:')
            self.addCleanup(db.close)
            db.executescript((ROOT / 'deploy/d1/migrations/0001_baseline.sql').read_text())
            db.executescript(sql)
            with self.assertRaises(sqlite3.IntegrityError):
                db.executescript(sql)
            questions = dict(db.execute("SELECT quest_id,payload FROM problem_payload WHERE quality_status='approved'"))
            modules = list(db.execute('SELECT modules_json FROM course_v2 WHERE is_public=1 AND is_demo=0'))
            self.assertEqual(len(questions), 654)
            self.assertEqual(len(modules), 109)
            catalog = json.loads(content.read_text())
            index = json.loads((Path(d) / 'library.json').read_text())
            self.assertEqual(index, [
                dict(id=b['id'], topic=b['topic'], subject=b['subject'], count=len(b['items']))
                for b in catalog['books']
            ])
            db.executescript((ROOT / 'deploy/cloudflare/d1/catalog/0001_catalog.sql').read_text())
            library_sql = subprocess.check_output(['python3', 'lab/library.py', content], cwd=ROOT, text=True)
            db.executescript(library_sql)
            self.assertNotIn('choice_answer_index', library_sql)
            for book in index:
                for kind, field, count in [('textbook', 'chapters', 2), ('problem_book', 'items', 6)]:
                    row = db.execute(
                        "SELECT payload FROM d1_catalog_content WHERE content_id=? AND kind=? AND state='published'",
                        (kind + ':' + book['id'], kind)
                    ).fetchone()
                    payload = json.loads(row[0])
                    self.assertEqual(payload['course_id'], book['id'])
                    self.assertEqual(payload['title'], book['topic'])
                    self.assertEqual(len(payload[field]), count)
            with self.assertRaises(sqlite3.IntegrityError):
                db.executescript(library_sql)
            rows = [row for book in catalog['books'] for row in book.get('rows', [])]
            self.assertEqual(len(rows), 232)
            self.assertEqual([r['code'] for r in rows if r['code']],json.loads((ROOT/'lab/codes.json').read_text()))
            self.assertEqual(len(set(r['code'] for r in rows if r['code'])),190)
            self.assertEqual(len({c['id'] for c in catalog['courses']}),109)
            for row in rows:
                self.assertEqual(len(set(row['values'])),8)
            extension = subprocess.check_output(['python3','lab/seed.py',content,'--extension'],cwd=ROOT,text=True)
            self.assertEqual(len(extension.splitlines()),672)
            self.assertTrue(all(s.startswith('INSERT INTO ') and 'lab-v1-unit' in s for s in extension.splitlines()))
            for (payload,) in modules:
                steps = json.loads(payload)
                self.assertEqual([s['pass_rate'] for s in steps], [66,100])
                for step in steps:
                    self.assertEqual(len(step['problem_ids']), 3)
                    for uid in step['problem_ids']:
                        q = json.loads(questions.pop(uid))
                        self.assertEqual(q['header']['quest_id'], uid)
                        self.assertEqual(len(set(q['data']['quest_options'])), 5)
                        self.assertTrue(q['solves'][0]['explanation'])
            self.assertFalse(questions)
