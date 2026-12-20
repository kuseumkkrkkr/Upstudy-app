"""Opt-in HTTP smoke test for a disposable, freshly migrated local PostgreSQL DB.

Run from omj with DATABASE_URL=postgresql://...@127.0.0.1:.../qa_<name>
and OMJ_JWT_SECRET set; use PYTHONPATH=. python tests/smoke_clean_postgres.py.
Never use production DBs or data. All accounts and content here are synthetic.
"""
import json
import os
import re
from urllib.parse import urlsplit
import secrets

import psycopg
from fastapi.testclient import TestClient

dsn = os.environ.get('DATABASE_URL', '')
target = urlsplit(dsn)
if (target.scheme not in {'postgres', 'postgresql'}
    or target.hostname not in {'127.0.0.1', '::1'}
    or not re.fullmatch(r'/qa_\w+', target.path)
    or target.query or target.fragment):
    raise SystemExit('DATABASE_URL must be a disposable local qa_ PostgreSQL database.')
if len(os.environ.get('OMJ_JWT_SECRET', '')) < 32:
    raise SystemExit('Set a fresh local-only OMJ_JWT_SECRET.')

from server import app

c = TestClient(app)
def call(method,path, body=None, token=None, code=200):
    response=c.request(method,path,json=body,headers={'Authorization':'Bearer '+token} if token else {})
    if response.status_code!=code: raise AssertionError(f'{method} {path}: {response.status_code} expected {code}; {response.text[:400]}')
    r=response.json()
    if code <400 and 'data' in r:
        assert r.get('success',True), (path,r.get('message'))
        assert r['data'] is not None, (path,r.get('message'))
        return r['data']
    return r
with psycopg.connect(dsn) as db:
    for table in ('users','course_v2','group_assignment','problem_payload'):
        assert db.execute('select count(*) from '+table).fetchone()==(0,),table
print('empty schema users/courses/assignments/problems',flush=True)
pwd='Aa1'+secrets.token_hex(6)
teacher={'email':'qa-teacher@example.invalid','name':'검증교사','password':pwd}
call('POST','/auth/teacher/register',teacher,code=201)
T=call('POST','/auth/teacher/login',{k:teacher[k] for k in ('email','password')})['token']
assert call('GET','/auth/me',token=T)['role']=='teacher'
S=[]
for suffix,name in [('alpha','김학생'),('beta','이학생')]:
    s={'username':'test'+suffix,'name':name,'grade':'고2','password':pwd}
    call('POST','/auth/register',s,code=201)
    login=call('POST','/auth/login',{k:s[k] for k in ('username','password')})
    assert call('GET','/auth/me',token=login['token'])['role']=='student'
    S.append((login['user_id'],login['token']))
print('student signup/login x2 and teacher signup/login',flush=True)
aid=call('POST','/academy',{'name':'검증 학원'},T)['academy_id']
gid=call('POST','/academy/groups',{'academy_id':aid,'name':'검증 반','friend_verification_required':False},T)['group_id']
for uid,_ in S: call('POST','/academy/members',{'group_id':gid,'user_id':uid,'role':'student'},T)
fixture={'header':{'quest_id':'freshqa-problem'},'info':{'hash_tag':['일차방정식']},'data':{'quest_title':{'blocks':[{'type':'text','content':'3x−7=8의 해는?'}]},'quest_answer':{'blocks':[{'type':'text','content':'5'}]},'question_type':'short_answer'},'solves':[]}
from psycopg.types.json import Jsonb
with psycopg.connect(dsn) as db:
    db.execute("INSERT INTO problem_payload (quest_id,difficulty_tier,difficulty_score,quality_status,payload) VALUES (%s,1,100,'approved',%s)",(fixture['header']['quest_id'],Jsonb(fixture)))
course={'id' :'freshqa-course','title':'격리 QA 코스','duration':'1주','access_academy_id':aid,'access_group_id':gid,'modules':[{'id':'unit-a','type':'problem_solve','title':'문제 풀이','pass_rate':80,'problem_ids':['freshqa-problem']}]}
call('POST','/courses/v2',course,T)
assign=call('POST','/academy/assignments',{'group_id':gid,'kind':'course','ref_id':course['id'],'target_user_ids':[S[0][0]]},T)
assert assign.get('target_user_ids')==[S[0][0]],assign
assert not assign.get('enrollment_errors') and not assign.get('delivery_errors'),assign
A=assign['assignment_id']
mine=call('GET','/academy/assignments/my',token=S[0][1])['items']; assert [m['assignment_id'] for m in mine]==[A]
assert call('GET','/academy/assignments/my',token=S[1][1])['items']==[]
assert call('GET','/academy/submissions?assignment_id='+A,token=S[1][1])['items']==[]
state=call('GET','/courses/v2/runtime/state/'+course['id'],token=S[0][1]); assert state['status']=='in_progress'
request={'course_id':course['id'],'module_id':'unit-a'}
loaded=call('POST','/courses/v2/runtime/problem-solve/load',request,S[0][1])
assert [q['header']['quest_id'] for q in loaded['quests']]==['freshqa-problem'],loaded
result=call('POST','/courses/v2/runtime/submit',{**request,'correct_count':1,'total_count':1},S[0][1])
assert result['passed'] is True,result
state=call('GET','/courses/v2/runtime/state/'+course['id'],token=S[0][1]); assert state['status']=='completed',state
print('fixed problem load / existing course submission / persisted completion',flush=True)
sub=call('GET' ,'/academy/submissions?assignment_id='+A,token=S[0][1])['items']; assert len(sub)==1
sid=sub[0]['submission_id']
call('POST','/academy/submissions/'+sid+'/submit',{'status':'submitted','data_json':json.dumps({'qa':'complete'})},S[0][1])
teacher_rows=call('GET','/academy/submissions?assignment_id='+A,token=T)['items']
assert len(teacher_rows)==1 and teacher_rows[0]['user_id']==S[0][0] and teacher_rows[0]['status']=='submitted',teacher_rows
print('course creation / selected student enrollment / assignment visibility / submission / teacher review',flush=True)
