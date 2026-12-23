"""Trace route literals to Flutter code and related review screens. No network access."""
from collections import defaultdict
from pathlib import Path
import re

here=Path(__file__).resolve().parent
root=here.parents[1]
directories={'학생':'lib/shared/services/api','교사':'s11_teacher/lib/services'}
calls=defaultdict(dict)
for role,folder in directories.items():
    for file in sorted((root/folder).glob('*.dart')):
        for number,line in enumerate(file.read_text().splitlines(),1):
            if line.strip().startswith('//'):
                continue
            for value in re.findall(r"""['"](/[a-z][^"'\s]*)['"]""",line):
                calls[value].setdefault(role,f'../../{file.relative_to(root)}#L{number}')

screens={line.split('|')[0]:line.split('|')[1] for name in ('screens','extra','teacher','parent')
         for line in (here/(name+'.txt')).read_text().splitlines() if '|' in line}
related=dict(academy='t_groups',social='friends',courses='course',quests='t_bank',auth='login',
             marketplace='market',rating='rating',challenges='daily',teacher='t_docs',analysis='solve',
             textbooks='text',account='profile',exams='exam',ox_quiz='ox',habit='today',serverchat='',
             csat='hard',weakness='weak',ws='chat',history='history',graphs='graph',solve_analysis='stats',user='settings')
related.update({'exam-editor':'t_exam','level-tests':'level','continue':'pad'})
specific={'/auth/teacher/login':'t_login','/auth/teacher/register':'t_signup','/auth/register':'signup',
          '/quests/tray':'t_tray','/courses/hash-tags':'t_tags','/quests/generation-tags':'t_searchtag',
          '/teacher/documents':'t_docs','/courses/enrolled':'enrolled','/courses/v2/runtime/submit':'labscore',
          '/courses/v2/runtime/problem-solve/load':'labquestion','/courses/v2/runtime/problem-solve/grade':'labfeedback',
          '/account/system-notices':'notice','/academy/assignments':'t_assign','/academy/assignments/my':'assign',
          '/academy/attendance':'t_attend','/academy/consult':'t_consult','/academy/tuition':'t_pay'}
qa={'/auth/login','/auth/teacher/login','/courses','/courses/hash-tags','/quests/generation-tags','/quests/tray','/teacher/documents'}
qa.update({'/account/system-notices','/social/study-groups/mine','/social/study-groups/notices/my/system',
           '/academy/students/me/schedule','/challenges/daily-quests','/account/summary','/rating/user','/rating/tags',
           '/history/solve','/weakness/tags','/courses/enrolled'})
def inspect(value):
    group=value.split('/')[1]
    screen=specific.get(value,related[group])
    if value.startswith('/social/study-group'):screen='groups'
    if value.startswith('/teacher/store'):screen=''
    if value in qa: state='검토 계정 연결'
    elif value.startswith(('/serverchat','/quests/generate','/quests/variants','/courses/v2/ai','/exam-editor/arrange/ai','/analysis/','/ox_quiz/generate')):state='자동 처리 꺼짐'
    elif '/purchase' in value or value.startswith('/teacher/store'):state='결제 미연결'
    elif value.startswith('/courses/v2/runtime/problem-solve/') or value=='/courses/v2/runtime/submit':state='공개 평가는 별도 서버 채점'
    elif value.startswith('/continue/'):state='필기 탭 보관'
    else:state='화면에서 직접 호출 안 함'
    link=f'[{screens[screen]}](https://app-wireframes.math-flow-classroom-641469e.pages.dev/#{screen})' if screen else '—'
    return state,link

lines=['# Flutter 경로와 공개 화면 대조표','',
       f'두 서비스 디렉터리의 Dart 파일에서 경로 문자열 {len(calls)}종을 찾았다. 학생과 교사 링크는 각 문자열의 첫 선언 또는 참조 위치다. 같은 경로의 여러 HTTP 동작은 한 줄로 표시하며 변수명이 다른 문자열은 각각 센다. 조합해서 만드는 경로, 하위 폴더, 학부모 웹 전용 호출은 집계에서 제외한다.',
       '', '관련 화면은 기능을 비교할 진입점이다. 해당 경로의 모든 세부 동작을 제공한다는 뜻은 아니다. 직접 호출 여부는 연결형 시안 기준이며 운영 API의 구현 유무를 판정하지 않는다. [실제 요청과 검증 범위](CONNECTED.md)를 함께 참고한다.',
       '', '|경로 문자열|Flutter 위치|관련 화면|시안에서의 처리|','|---|---|---|---|']
for value,roles in sorted(calls.items()):
    state,screen=inspect(value)
    refs=' · '.join(f'[{role}]({ref})' for role,ref in roles.items())
    lines.append(f'|`{value}`|{refs}|{screen}|{state}|')
(here/'ROUTES.md').write_text('\n'.join(lines)+'\n')
