"""No Cloudflare credentials required: contracts of the D1 SQL baseline."""
import importlib.util
import os
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / 'deploy/d1/migrations/0001_baseline.sql'
GENERATOR = ROOT / 'scripts/build_d1_baseline.py'

class D1BaselineTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        self.sql = MIGRATION.read_text(encoding='utf-8')
        self.db.executescript(self.sql)

    def test_all_baseline_tables_are_strict_and_empty(self):
        tables = self.db.execute(
            "SELECT name, strict FROM pragma_table_list WHERE schema='main' AND name NOT LIKE 'sqlite_%'"
        ).fetchall()
        self.assertEqual(len(tables), 47)
        self.assertTrue(all(strict == 1 for _, strict in tables))
        self.assertTrue(all(self.db.execute(f'SELECT COUNT(*) FROM "{name}"').fetchone() == (0,)
                            for name, _ in tables))
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_regeneration_and_unreviewed_migrations(self):
        spec = importlib.util.spec_from_file_location('baseline_generator', GENERATOR)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        source = Path(os.getenv('AIFLOW_SCHEMA_SOURCE', str(ROOT/'omj/migrations/postgres')))
        self.assertEqual(module.build(source), self.sql)
        with TemporaryDirectory() as fixture:
            with self.assertRaisesRegex(ValueError, 'unreviewed'):
                module.build(Path(fixture))

    def test_problem_constraints_and_json(self):
        query = ('INSERT INTO problem_payload (quest_id,difficulty_tier,difficulty_score,payload) '
                 'VALUES (?,?,?,?)')
        for invalid in [('invalid', 6, 10, '{}'), ('invalid', 1, 0, '{}'),
                        ('invalid', 1, 10, '{bad')]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(query, invalid)
        self.db.execute(query, ('ok', 1, 10, '{"info":{"difficulty_score":10}}'))
        self.assertEqual(self.db.execute(
            "SELECT json_extract(payload,'$.info.difficulty_score'),tags,quality_status "
            "FROM problem_payload WHERE quest_id='ok'"
        ).fetchone(), (10, '[]', 'pending'))

    def test_fresh_marketplace_ledger_includes_reason_3(self):
        q = ('INSERT INTO student_point_ledger '
             '(user_id,delta_points,reason_code,ref_id,source_date) VALUES (?,?,?,?,?)')
        self.db.execute(q, ('fixture', 1, 3, 'r1', '2026-12-19'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(q, ('fixture', 1, 4, 'r2', '2026-12-19'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(q, ('fixture', 1, 3, 'r1', '2026-12-19'))
        self.assertEqual(self.db.execute(
            "SELECT id FROM student_point_ledger"
        ).fetchall(), [(1,)])

    def test_boolean_and_foreign_key_enforcement(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO level_test_template VALUES ('bad','v1',0,2,'date')")
        self.db.execute("INSERT INTO level_test_template(template_id,version,form_index) VALUES('ok','v1',0)")
        self.assertEqual(self.db.execute('SELECT active FROM level_test_template').fetchone(), (1,))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO user_tag_rating(user_id,tag) VALUES ('missing','t')")
        self.db.execute("INSERT INTO user_rating(user_id) VALUES ('u')")
        self.db.execute("INSERT INTO user_tag_rating(user_id,tag) VALUES ('u','t')")
        self.db.execute("DELETE FROM user_rating WHERE user_id='u'")
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM user_tag_rating').fetchone(), (0,))

    def test_replay_does_not_change_data_and_composite_key(self):
        self.db.execute("INSERT INTO user_kv(user_id,key,value) VALUES('one','k','v1'),('two','k','v2')")
        self.db.executescript(self.sql)
        self.assertEqual(self.db.execute('SELECT user_id,key,value FROM user_kv ORDER BY user_id').fetchall(),
                         [('one', 'k', 'v1'), ('two', 'k', 'v2')])
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO user_kv(user_id,key,value) VALUES('one','k','v3')")

if __name__ == '__main__':
    unittest.main()
