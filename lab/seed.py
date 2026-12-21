"""Build INSERT-only SQL from verified lab content. Never connects to a database."""
import json
from pathlib import Path
import sys

def encode(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False)

def insert(table,fields):
    def literal(x):
        if type(x) is int:
            return str(x)
        return "'" + (x if isinstance(x,str) else encode(x)).replace("'","''") + "'"
    return f"INSERT INTO {table} ({','.join(fields)}) VALUES ({','.join(map(literal,fields.values()))});"

def statements(content):
    for p in content['problems']:
        yield insert('problem_payload',dict(quest_id=p['quest_id'],difficulty_tier=p['tier'],
            difficulty_score=p['payload']['info']['difficulty_score'],quality_status='approved',
            tags=[p['tag']],payload=p['payload']))
    for c in content['courses']:
        hard = c['id'].startswith('lab-v1-final-')
        yield insert('course_v2',dict(id=c['id'],title=c['title'],owner_user_id='aiflow-lab',
            description=c['description'],tags=[c['subject'],'수학 실험실'],difficulty='수능 심화' if hard else '기본·응용',
            duration='75분' if hard else '16분',is_public=1,is_demo=0,modules_json=c['modules'],
            pass_policy_json={'all_modules':True},runtime_flags_json={'artifact':'/lab/'}))

if __name__=='__main__':
    data=json.loads(Path(sys.argv[1]).read_text())
    if '--extension' in sys.argv or '--challenge' in sys.argv:
        prefix='lab-v1-unit' if '--extension' in sys.argv else 'lab-v1-final-'
        for collection, field in [('courses','id'),('problems','quest_id')]:
            data[collection]=[x for x in data[collection] if x[field].startswith(prefix)]
    print('\n'.join(statements(data)))
