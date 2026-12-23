const icons={
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
 learn:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 notes:'M20 12v9H3V4h10M8 16l1-4 10-10 3 3-10 10z',
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',arrow:'M3 12h17m-6-6 6 6-6 6',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 alerts:'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21h4',
 profile:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-10 16-10 16 0',
 course:'M3 6h14a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h14M19 16l2 2-2 2',
 assign:'M8 4H5v17h14V4h-3M8 2h8v5H8zM8 14l3 3 5-6',
 cal:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M8 15h2m4 0h2',
 graph:'M3 3v18h18M6 8q7 20 15-5',
 timer:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 2h4M12 8v6l3 2',
 check:'M4 12l5 5L20 6',add:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5 5 19',
 undo:'M9 4l-6 6 6 6M4 10h10q7 0 7 7v3',erase:'M3 13l11-11 8 8-11 11H9l-6-6zM8 8l8 8M10 21h12',
 chat:'M21 11a9 8 0 0 1-9 8H9l-5 3 1-6A9 8 0 1 1 21 11z',
 rank:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
 mark:'M6 3h12v18l-6-4-6 4z',play:'M6 3l15 9-15 9z',
 eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 settings:'M2 7h5m4 0h11M2 17h11m4 0h5M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
}
const icon=k=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(icons[k]||icons.learn)+'"/></svg>'
const div=(c,t)=>'<div class="'+c+'">'+t+'</div>', b=t=>'<b>'+t+'</b>', sm=t=>'<small>'+t+'</small>', h=t=>'<h4>'+t+'</h4>', p=t=>'<p>'+t+'</p>', big=t=>'<h3>'+t+'</h3>', blue=t=>'<i>'+t+'</i>'
const soft=t=>div('soft',t),card=t=>div('panel',t),muted=t=>div('plain',t),ey=t=>div('eyebrow',t),tag=t=>div('badge',t),pair=(a,b)=>div('between',a+b),line=(a,v)=>div('line',sm(a)+b(v)),num=t=>div('num',t),math=t=>div('formula',t),progress=x=>div('meter','<div style="width:'+x+'%"></div>')
const action=(key,label,cl='')=>'<button class="'+cl+'" data-go="'+key+'">'+label+'</button>'
const row=(key,title,desc='',ic=key)=>action(key,(ic?div('tile',icon(ic)):'')+div('desc',b(title)+(desc?sm(desc):''))+icon('next'),'row')
const btn=(k,t,alt=false)=>action(k,t,alt?'cta alt':'cta'),link=(k,t)=>action(k,t,'link'),stub=t=>div('cta',t)
const field=(t,v='',end='')=>div('label',t)+div('field',(v||sm(t+' 입력'))+end)
const find=t=>div('field find',icon('search')+t), tabs=(text,n=0)=>div('seg',text.split('|').map((t,i)=>'<span class="'+(i===n?'chosen':'')+'">'+t+'</span>').join(''))
const tabLinks=(labels,keys,sel)=>div('seg',labels.split('|').map((t,i)=>action(keys[i],t,i===sel?'chosen':'')).join(''))
const sw=(t,v,y=true)=>div('row',div('desc',b(t)+sm(v))+div('toggle'+(y?' y':''),''))
const stats=(a,x,c,y)=>div('two',card(sm(a)+num(x))+card(sm(c)+num(y)))
const bars=(values=[30,44,35,60,72,58,88])=>div('bars',values.map(x=>'<span style="height:'+x+'%"></span>').join(''))
const graph='<svg viewBox="0 0 300 138" class="plot" aria-label="이차함수 그래프">'+Array.from({length:14},(_,i)=>'<path stroke="#ddd" stroke-width=".6" d="M'+(20+i*20)+' 4v128 M10 '+(9+i*20)+'h280"/>').join('')+'<path d="M5 77h289M92 4v131" stroke="#747474"/><path d="M102 6.22Q164 219.78 226 6.22" stroke="#2457eb" fill="none" stroke-width="3"/><circle cx="164" cy="113" r="5" fill="#2457eb"/><text x="175" y="124" font-size="12" fill="#191919">(2, −1)</text></svg>'
const curve='y = (x − 2)² − 1',plot=math(curve)+graph
const week=div('week',[...'월화수목금토일'].map(t=>'<span>'+t+'</span>').join(''))
const days=(n=7)=>week+div('days',Array.from({length:n},(_,i)=>n===7?i+8:i+1).map(t=>'<span class="'+(t===10?'sel':[3,6,9,12,16,23,27].includes(t)?'event':'')+'">'+t+'</span>').join(''))
const lesson=ey('공통수학 1　 /　이차함수'),q=ey('03　함숫값 구하기')+big('함수 f(x) = x² + 3 에서<br>f(−3)의 값을 구하세요.')
const ruler=div('step',['01','02','03','04','05','06'].map((v,i)=>'<span class="'+(i===2?'on':'')+'">'+(i<2?'✓':v)+'</span>').join(''))
const scribble='<svg class="writing" viewBox="0 0 270 95" fill="none" stroke="#161616" stroke-linecap="round" stroke-width="1.9"><path d="M20 35q22-1 21-12t-12 0l-4 31q-3 10-8 2M54 15q-18 22-2 37m5-18h11m6-10q21-5 6 6 16 3-3 14M94 16q13 17 0 37m17-22h16m-16 7h16M147 16q-14 13-4 34m7-18h10m6-8q19-7 6 6 15 4-4 14m15-29q12 15 1 35m6-38q13-6 2 8h7m8 13h15m-8-9v16m16-16q17-5 6 6 13 4-5 12M112 67h16m-16 7h15m19 7q10-25-1-19t3 8m16-1h12m-6-6v14m17-16q16-3 7 7 8 8-8 13"/></svg>'
const ink=div('tools',div('tile',icon('notes'))+icon('erase')+icon('undo')+blue('●')+'●　<span style="color:#bd4e43">●</span>'+action('pen',icon('settings')))
const sheet=div('lines',scribble),solution=card(ey('풀이')+math('f(−3) = (−3)² + 3')+math('= 9 + 3 = 12')+p('−3 전체를 괄호로 묶은 뒤 제곱해요.'))
const clock=(time,t)=>div('clock','<div>'+sm(t)+b(time)+'</div>')
const person=(key,name,desc,status='')=>action(key,div('avatar',name[0])+div('desc',b(name)+sm(desc))+sm(status),'row')
const step=(n,t)=>pair(ey('학생 계정 만들기'),sm(n+' / 3'))+progress(n*33.333)+big(t)
const filters=find('단원명 또는 과목 검색')+tabs('전체|중학|고등|수능 심화')
const chapters=(to,note,ic)=>row(to,'이차함수',note,ic)+row(to,'이차방정식과 이차함수','공통수학 1　·　03',ic)+row(to,'여러 가지 방정식','공통수학 1　·　04',ic)+row(to,'경우의 수','공통수학 1　·　05',ic)
const track=soft(lesson+big('이차함수의 그래프')+progress(50)+line('완료한 활동','2 / 4'))
const timeline=row('read','01　그래프 관찰','완료','check')+row('diag','02　선수 개념 확인','완료','check')+row('work','03　문제 연습','2 / 6문제','notes')+row('exam','04　단원 평가','연습 후 응시','assign')
const notice=ey('수학 탐구반　·　6월 10일')+big('금요일 과제 안내')+p('이차함수 문제 6개를 풀고 금요일 오후 8시까지 제출하세요. 풀이 과정도 노트에 적어 보세요.')
const assignment=tag('6월 12일 금요일 20:00까지')+big('이차함수 연습 과제')+p('수학 탐구반　·　6문제')+progress(33)+line('답안 작성','2 / 6')
const choice=(a,c)=>div('row',div('grow',a)+blue(c?'◉':'○'))
const friend=person('chat','이서윤','오늘 같이 복습할래?','16:20')+person('chat','정하준','그래프 문제 풀었어!','어제')
const bookCover=t=>soft(ey('공통수학 1　　 03')+big(t)+graph)
const summary=stats('정답','5 / 6','걸린 시간','12분')+h('문항별 결과')+div('step','<span>✓</span><span>✓</span><span class="on">×</span><span>✓</span><span>✓</span><span>✓</span>')
const material=lesson+big('꼭짓점은 어디로 움직일까?')+p('식을 바꿔 보면서 그래프의 가장 낮은 점을 찾아보세요.')+soft(plot)
const V={}
function add(id,heading,body,foot='',kind='page'){if(V[id])throw Error(id);V[id]={heading,body,foot,kind}}
const modal=(id,title,body,foot)=>add(id,title,body,foot,'sheet')
const auth=(id,title,body,foot)=>add(id,title,body,foot,'auth')
auth('login','학생 로그인',p('지난 학습을 이어가세요.')+field('아이디 또는 이메일',sm('아이디 또는 이메일 입력'))+field('비밀번호',sm('비밀번호 입력'),icon('eye'))+btn('home','로그인')+div('cta alt',icon('chat')+'카카오로 계속하기')+link('signup','처음 오셨나요? 회원가입')+soft(row('read','수학 실험실 체험','로그인 없이 그래프를 움직여 보세요','graph')),pair(link('about','서비스 소개'),link('outside','교사 · 학부모')))
auth('signup','',step(1,'어떤 수학을 공부하나요?')+field('이름','김지우')+field('학교','한빛고등학교')+tabs('중학교|고등학교',1)+field('학년','1학년',icon('next'))+field('과목','공통수학 1',icon('next')),btn('account','다음　·　계정 정보'))
auth('account','',step(2,'로그인 정보를 정해 주세요')+field('아이디','jiwoo10')+p('영문과 숫자 4~16자')+field('비밀번호','••••••••••••',icon('eye'))+p('영문과 숫자를 포함한 12~20자')+field('비밀번호 확인','••••••••••••')+field('이메일 · 선택','name@example.com'),btn('confirm','입력 정보 확인'))
auth('confirm','',step(3,'이대로 시작할까요?')+card(line('이름','김지우')+line('학교','한빛고등학교')+line('과정','고등학교 1학년')+line('과목','공통수학 1')+line('아이디','jiwoo10'))+choice('입력 정보와 이용 안내를 확인했어요.',true)+link('signup','학생 정보 수정'),stub('가입하고 시작하기'))
auth('about','수학을 직접 움직여 보세요',bookCover('이차함수의 그래프')+p('그래프를 탐색하고 직접 풀어보세요. 틀린 문제는 노트에서 다시 만날 수 있어요.')+btn('read','교재 체험하기')+link('login','학생 로그인'),sm('도입 및 이용 문의　·　문의하기'))
auth('outside','어떤 앱을 열까요?',p('사용하는 계정에 맞는 화면을 선택하세요.')+card(row('login','학생','학습과 복습','learn'))+card(div('row',div('tile',icon('assign'))+b('교사')+sm('수업과 과제 관리')))+card(div('row',div('tile',icon('profile'))+b('학부모')+sm('연결된 자녀의 진도'))))
const shelf=(key,code,title,sub,mark)=>action(key,div('cover '+code,mark)+div('desc',b(title)+sm(sub))+icon('next'),'row volume')
const goTile=(k,ic,t)=>action(k,icon(ic)+t,'shortcut')
const stack=(...xs)=>div('shortcuts',xs.map(x=>goTile(...x)).join(''))
add('home','오늘',pair(ey('6월 10일 수요일'),link('cal','일정 보기'))+
 div('feature',pair(tag('공통수학 1　/　문제집'),sm('2 / 6 완료'))+
 big('이차함수')+p('함숫값과 그래프의 꼭짓점')+graph+progress(33)+btn('solve',icon('play')+'3번부터 이어 풀기'))+
 pair(h('할 일 1개'),link('today','전체 보기'))+row('assign','이차함수 연습 과제','금요일 20시 마감 · 남은 4문제','assign')+
 link('pick','다른 단원 찾기'))
add('learn','학습',shelf('text','black','교재','개념을 읽고 그래프로 확인','ƒ')+
 shelf('book','paper','문제집','기본부터 수능 심화까지','01')+
 shelf('mycourse','blue','코스','학습 순서와 이수 조건','∑')+
 h('학습 중인 코스')+div('resume',pair(b('이차함수의 그래프'),sm('2 / 4단계'))+progress(50)+link('path','학습 계속하기 →'))+
 h('바로가기')+stack(['assign','assign','과제'],['pad','notes','필기'],['graph','graph','그래프'],['tools','timer','도구']))
add('notes','노트',pair(ey('이번 주'),link('activity','기록 보기'))+
 div('resume',pair(big('복습할 문제 3개'),icon('notes'))+p('이차함수 2개 · 나머지정리 1개')+btn('wrong','오답 다시 풀기'))+
 row('pad','필기 노트','웹에서는 임시 필기만 가능해요','notes')+
 pair(h('최근 7일'),b('5일 학습'))+bars([52,71,0,0,78,39,61])+week+
 stack(['rating','graph','레이팅'],['badges','rank','업적'],['alerts','alerts','공지'],['marks','mark','북마크']))
add('all','전체',find('메뉴 찾기')+h('공부하기')+
 stack(['home','home','오늘'],['mycourse','course','코스'],['library','learn','자료실'],['wrong','notes','오답 노트'],['level','rank','레벨 테스트'],['cal','cal','일정'],['assign','assign','과제'],['tools','timer','학습 도구'])+
 h('함께 공부하기')+stack(['friends','chat','친구'],['groups','profile','스터디 그룹'],['market','learn','마켓'],['arena','rank','대결'])+
 h('내 계정')+row('profile','내 프로필','','profile')+row('settings','설정','','settings'))
modal('search','통합 검색',find('함수, 코스, 친구 검색')+h('최근 검색')+row('read','이차함수','탐구 교재','learn')+row('mycourse','공통수학 1','내 코스','course')+h('바로가기')+row('library','자료실')+row('wrong','오답 노트','','notes')+row('groups','스터디 그룹','','profile'))
modal('alerts','알림',tabs('전체|친구|공지')+row('post','금요일 과제 안내','수학 탐구반　·　10분 전','alerts')+row('requests','새 친구 요청 1건','어제','profile')+div('hint',b('그룹 초대를 불러오지 못했어요')+p('연결을 확인한 뒤 다시 시도하세요.'))+link('settings','알림 설정'))
add('today','일정과 코스',ey('6월 10일 수요일')+days()+row('tasks','오늘 할 일','남은 학습 2개','cal')+row('daily','일일 테스트','10분　·　5문제','timer')+h('학습 중')+track+btn('path','코스 이어가기')+link('mycourse','내 코스 전체 보기'))
modal('tasks','오늘 할 일',line('완료','1 / 3')+progress(33)+row('read','개념 읽기','완료','check')+row('assign','이차함수 과제','남은 문항 4개','assign')+row('daily','일일 테스트','아직 시작하지 않았어요','timer'),btn('cal','일정 전체 보기',true))
modal('pick','다른 단원 찾기',filters+chapters('solve','최근 학습','course'))
add('text','교재',pair(ey('읽던 교재'),link('library','내 자료실'))+
 div('resume',lesson+big('꼭짓점은 어디로 움직일까?')+p('18쪽　/　42쪽')+btn('read','이어서 읽기'))+
 h('단원 찾기')+filters+chapters('read','최근 열람 · 공통수학 1','learn'))
add('book','문제집',pair(ey('풀던 문제집'),link('owned','내 문제집'))+
 div('resume',lesson+big('함숫값부터 최솟값까지')+progress(33)+pair(sm('2 / 6문제'),link('work','3번 이어 풀기 →'))) +
 h('문제 찾기')+find('단원명 또는 문제집 검색')+
 row('work','기본 연습','개념을 하나씩 확인','notes')+row('hard','수능 심화','4점 문항과 고난도 추론','rank'))
add('owned','내 문제집',tabs('진행 중 2|완료 1')+track+btn('solve','3번 문제 이어 풀기')+card(ey('수학 Ⅰ　·　수열')+big('등차수열과 등비수열')+progress(67)+row('work','4 / 6문제 완료','','notes'))+link('book','다른 문제집 찾기'))
add('read','탐구 교재',material+line('가로로 이동','2')+progress(70)+line('세로로 이동','−1')+progress(40)+p('오른쪽으로 2, 아래로 1만큼 움직이면 꼭짓점은 (2, −1)이 됩니다.')+row('memo','이 단원에 메모하기','','notes')+link('diag','선수 개념 확인'),btn('work','연습 문제 풀기'),'study')
add('diag','선수 개념 확인',lesson+line('함숫값 이해','1 / 3')+progress(33)+card(q+field('답','숫자로 입력'))+p('풀기 어렵다면 모른다고 답해도 괜찮아요. 앞에서 놓친 개념을 찾을 수 있어요.')+link('diagresult','잘 모르겠어요'),btn('diagresult','답 확인하기'),'study')
add('diagresult','진단 결과',soft(ey('먼저 복습할 개념')+big('음수의 제곱')+p('−3을 제곱할 때 부호가 어떻게 달라지는지 살펴보세요.'))+h('개념 연결')+row('read','정수의 곱셈','확인 완료','check')+row('read','음수의 제곱','여기에서 막혔어요','search')+row('work','함숫값 계산','복습 후 다시 풀기','graph')+link('diag','다시 진단하기'),btn('read','놓친 개념 복습하기'))
add('work','이차함수 문제집',pair(lesson,sm('2 / 6'))+ruler+card(q+math('f(−3) = ?')+btn('solve','3번 풀기')+link('answer','해설 펼치기'))+row('unit','코스 평가','연습을 마치면 도전하세요','assign')+row('memo','단원 메모','','notes')+p('인쇄용 PDF　　단원　 /　 전체'))
add('hard','수능 심화',ey('고등 수학　·　고난도')+soft(tag('도전')+big('30번 너머 · 종합')+p('여러 개념을 연결하는 추론 문제 6개')+btn('work','종합 문제 보기'))+h('주제별 연습')+['지수·로그와 삼각함수','수열과 이산 추론','미적분','확률과 통계','기하'].map((t,i)=>row('work',t,'6문항',i===2?'graph':'notes')).join(''))
modal('memo','단원 메모',lesson+card(big('꼭짓점 읽는 법')+p('괄호 안 부호를 반대로 읽기!')+math(curve)+p('x = 2일 때 가장 작아진다.'))+line('단원에 연결된 메모','저장됨'),btn('read','교재로 돌아가기'))
add('library','자료실',find('내 교재, 시험지, 북마크 검색')+h('최근 본 자료')+card(row('reader','이차함수의 그래프','공통수학 1　·　18쪽부터','learn'))+h('내 자료')+row('text','교재','3권')+row('preview','시험지','2개','assign')+row('marks','책 북마크','4개','mark')+row('marks','문제 북마크','7개','notes')+row('archive','보관함','','all')+link('edit','교재 관리'))
add('reader','이차함수의 그래프',pair(ey('03　꼭짓점과 축'),sm('18 / 42쪽'))+big('최솟값은 어떻게 찾을까?')+p('제곱한 값은 0보다 작을 수 없습니다. 제곱 부분이 0이 되는 순간에 주목하세요.')+plot+muted(b('핵심 정리')+p('x = 2에서 최솟값은 −1입니다. 그래프의 대칭축은 직선 x = 2입니다.'))+pair(link('toc','목차'),link('marks','북마크')),btn('pad','필기 노트 열기',true),'study')
modal('toc','목차와 용어',tabs('목차|용어')+find('본문에서 찾기')+['함수와 그래프','이차함수의 뜻','꼭짓점과 축','그래프의 평행이동'].map((v,i)=>row('reader',i===2?blue(v):v,[4,11,18,25][i]+'쪽','learn')).join(''))
add('marks','북마크',tabs('교재 4|문제 7')+find('북마크 검색')+h('이번 주')+row('mark','꼭짓점과 축','이차함수　·　18쪽','mark')+row('mark','판별식으로 근의 개수 구하기','이차방정식　·　24쪽','mark')+h('지난주')+row('mark','나머지정리','다항식　·　9쪽','mark'))
modal('mark','책 북마크',lesson+big('꼭짓점과 축')+plot+line('교재 위치','18쪽')+link('marks','북마크 목록'),btn('reader','저장한 페이지 열기'))
add('archive','보관함',find('자료 제목 검색')+tabs('전체|교재|시험지')+h('6월')+row('reader','공통수학 1 개념 정리','교재　·　42쪽')+row('preview','중간고사 대비','시험지　·　20문제','assign')+h('5월')+row('preview','다항식 확인 평가','시험지　·　6문제','assign'))
add('edit','교재 관리',field('교재 제목','공통수학 1 개념 정리')+field('단원','이차함수')+row('tag','태그','고등 · 함수','mark')+h('본문')+card(big('꼭짓점과 축')+math(curve)+p('위 식에서 대칭축을 찾아보세요.'))+link('reader','학습 화면 미리보기'),stub('변경 내용 저장'))
modal('tag','태그 선택',find('개념 태그 검색')+tabs('전체|중학|고등',2)+choice('이차함수',true)+choice('평행이동',true)+choice('최댓값과 최솟값',false),btn('edit','2개 적용'))
add('course','코스',tabLinks('내 코스|코스 찾기',['mycourse','course'],1)+filters+row('detail','이차함수 완성','공통수학 1　·　4단계','course')+row('detail','이차방정식과 그래프','공통수학 1　·　4단계','course')+row('detail','경우의 수','공통수학 1　·　4단계','course')+row('hard','수능 심화','고난도 단원 탐색','rank')+link('mycourse','수강 중인 코스 보기'))
add('mycourse','코스',tabLinks('내 코스|코스 찾기',['mycourse','course'],0)+track+btn('path','이어서 학습하기')+row('course','새 코스 찾기','단원·과목별 탐색','search')+row('analysis','진도 분석','수강 중인 코스 2개','graph')+row('manage','코스 관리','순서와 비교','settings')+row('more','학습 바로가기','','all'))
modal('more','학습 바로가기',row('mycourse','내 코스','','course')+row('level','레벨 테스트','','rank')+row('restrict','제한 모드','','timer')+row('school','내신 대비','','assign')+row('activity','학습 기록','','graph'),btn('all','전체 메뉴 보기',true))
add('restrict','제한 모드',soft(ey('학습 환경')+big('필요한 도구에만 집중하기')+p('수업에 지정된 이용 범위를 확인하세요.'))+line('학습 자료','교재와 문제집')+line('사용할 도구','필기 노트')+row('focus','집중 모드 설정','','timer'))
add('school','내신 대비',ey('한빛고등학교　·　1학년')+big('어디까지 공부할까요?')+choice('다항식',false)+choice('방정식과 부등식',true)+choice('이차함수',true)+choice('경우의 수',false)+link('curr','전체 단원 보기'),btn('mode','선택한 단원 연습'))
add('detail','코스 상세',bookCover('이차함수 완성')+p('그래프의 꼭짓점을 찾고, 식으로 최솟값을 설명해 봅니다.')+line('학습 순서','개념 → 진단 → 연습 → 평가')+row('policy','이수 조건','단계별 통과 기준 확인','assign')+link('path','학습 순서 보기'),stub('수강 신청'))
add('manage','코스 관리',p('자주 보는 코스를 위로 옮겨 보세요.')+card(line('01　이차함수 완성','≡')+line('02　경우의 수','≡'))+row('compare','두 코스 비교','','graph')+row('policy','이수 조건','','assign')+link('deletecourse','코스 삭제'),stub('순서 저장'))
modal('compare','코스 비교',tabs('이차함수|경우의 수')+stats('이차함수','50%','경우의 수','25%')+line('남은 단계','2개　 /　3개')+row('policy','이수 조건 확인','','assign'),btn('detail','코스 상세 보기'))
modal('policy','이수 조건',tag('이차함수 완성')+big('4단계를 모두 통과하세요')+p('개념을 탐구하고 선수 개념을 확인한 다음 문제 연습과 단원 평가를 마쳐요.')+line('연습','6문제 완료')+line('단원 평가','수강 코스의 통과 점수 적용')+muted('재응시 가능 여부는 각 평가의 안내를 확인하세요.'),btn('detail','코스로 돌아가기'))
add('analysis','진도 분석',ey('수강 중인 코스 2개')+stats('완료 활동','3 / 8','완료 코스','0개')+h('코스별 진도')+line('이차함수 완성','50%')+progress(50)+line('경우의 수','25%')+progress(25)+row('path','단원별 진행 현황','','course')+row('weak','약점 복습','음수의 제곱','notes'))
add('path','이차함수 완성',track+h('학습 순서')+timeline+row('curr','전체 커리큘럼','','all'),btn('unit','이번 단원 열기'))
add('unit','단원 학습',lesson+big('그래프의 가장 낮은 점 찾기')+soft(line('연습 문제','2 / 6')+progress(33)+btn('work','연습 이어가기'))+timeline+link('policy','이수 조건 보기'))
add('runtime','수업 활동',ey('수학 탐구반　·　활동 2 / 3')+big('꼭짓점과 축')+progress(66)+row('reader','선생님 교재','18쪽　·　읽기 완료','check')+row('ox','개념 OX','현재 활동','play')+row('solve','확인 문제','1문제','notes')+link('curr','다른 활동 선택'),btn('ox','퀴즈 시작'))
modal('curr','커리큘럼',ey('공통수학 1')+row('read','01　그래프 관찰','탐구 교재')+row('runtime','02　꼭짓점과 축','수업 활동','course')+row('work','03　단원 연습','문제집','notes')+row('policy','학습 목표와 이수 조건','','assign'))
add('assign','배정된 과제',tabs('진행 중 1|제출 완료 2')+card(assignment+btn('assignment','과제 열기'))+h('최근 제출')+row('report','다항식 확인 평가','6월 5일　·　5문제 정답','check')+row('report','인수분해 연습','6월 2일　·　제출 완료','check'))
add('assignment','과제 상세',assignment+card(ey('선생님 안내')+p('그래프를 먼저 그려 보고 답을 작성하세요. 제출한 답은 수정할 수 없습니다.'))+ruler+row('review','답안 확인','','assign'),btn('submit','미응답 3번부터 풀기'))
add('submit','이차함수 연습 과제',ruler+q+ink+sheet+field('3번 답안','12')+p('현재 작성 중인 답안입니다. 아직 제출되지 않았어요.'),btn('review','답안 확인하기'),'study')
modal('review','제출 전 확인',ey('이차함수 연습 과제')+line('작성한 답안','6 / 6')+div('step',[4,8,12,3,5,9].map((v,i)=>'<span>'+sm(i+1+'번')+'<br>'+v+'</span>').join(''))+div('hint','제출하면 답안을 수정할 수 없어요.')+link('submit','답안 검토하기'),btn('report','최종 제출'))
const wrongInk=div('lines',scribble.replace('M112 67h16','M101 70h7M112 67h16').replace('M101 70h7M112 67h16m-16 7h15m19','M101 67h16m-16 7h16m6-3h9m14'))
const problem=(id,title,body,footer)=>add(id,title,body,footer,'study')
problem('solve','이차함수　·　3 / 6',progress(33)+pair(ey('03　함숫값 구하기'),link('hint','힌트 보기'))+big('함수 f(x) = x² + 3 에서<br>f(−3)의 값을 구하세요.')+div('drawbar',action('pen',icon('notes')+' 펜')+'<button data-tool="undo">'+icon('undo')+' 한 획 지우기</button>')+div('lines','<canvas aria-label="손필기 영역"></canvas>'+scribble),div('check-answer','<input type="text" maxlength="12" inputmode="numeric" placeholder="답 입력" aria-label="답 입력">'+btn('right','정답 확인')))
problem('hint','한 번 더 풀어보기',q+div('hint',b('내 답　<span id="attempt">−6</span>')+p('부호를 다시 확인해 보세요.'))+soft(ey('힌트 1')+big('−3을 두 번 곱하면?')+math('(−3) × (−3)')+p('음수끼리 곱한 결과의 부호를 떠올려 보세요.'))+wrongInk,btn('solve','다시 풀기'))
problem('right','정답 확인',soft(pair(tag('정답'),sm('3 / 6 완료'))+num('12')+big('맞았어요!')+progress(50))+solution+link('answer','전체 해설 보기'),btn('home','오늘로 돌아가기'))
problem('answer','풀이 해설',q+solution+h('같은 개념')+row('read','음수의 제곱','개념 다시 읽기','learn')+row('wrong','오답 노트','','notes'),btn('solve','다시 풀기'))
modal('mode','어떻게 풀까요?',row('solve','간편 풀이','한 문제씩 풀고 바로 확인','play')+row('exam','시험지 풀이','모두 푼 뒤 한 번에 채점','assign')+row('weak','약점 복습','틀린 개념을 중심으로 연습','notes'))
add('level','레벨 테스트',soft(ey('첫 실력 진단')+big('어디부터 시작하면 좋을까요?')+p('지금 아는 만큼 풀면 다음 학습 범위를 정하는 데 도움이 돼요.')+stats('문항 수','25개','제한 시간','30분'))+h('시작하기 전에')+p('중간에 정답이 공개되지 않아요. 모든 문항을 풀고 답안을 한 번에 제출하세요.')+link('levelresult','지난 진단 결과'),btn('exam','레벨 테스트 시작'))
add('levelresult','진단 리포트',soft(ey('나의 첫 레이팅')+num('960')+line('정답 수','5 / 25')+progress(20))+h('먼저 복습해 보세요')+row('read','함숫값과 부호','개념 탐구 1단원','graph')+row('course','이차함수 완성','추천 코스','course')+link('rating','레이팅 확인'),btn('home','오늘의 학습으로'))
modal('daily','일일 테스트',ey('6월 10일　·　오늘의 학습')+big('짧게 실력을 확인해 보세요')+stats('문항 수','5개','예상 시간','10분')+line('오늘의 범위','이차함수'),btn('exam','시작하기'))
problem('ox','개념 OX　·　1 / 3',progress(33)+lesson+big('다음 문장이 맞을까요?')+soft(plot)+big('그래프의 꼭짓점은 (2, −1)이다.')+div('two',action('right',num('O'),'cta')+action('hint',num('X'),'cta alt')),p('답을 선택하면 풀이를 볼 수 있어요.'))
add('build','시험지 구성',ey('직접 선택')+row('pick','출제 범위','공통수학 1 · 이차함수','learn')+h('문제 선택')+choice('01　함숫값 구하기',true)+choice('02　꼭짓점 찾기',true)+choice('03　그래프의 평행이동',false)+line('선택한 문항','2개'),btn('preview','시험지 미리보기'))
add('preview','시험지 미리보기',pair(ey('공통수학 1'),sm('1 / 1쪽'))+card(big('이차함수 연습')+h('01　f(x) = x² + 3일 때 f(−3)은?')+math('답　________')+h('02　그래프의 꼭짓점을 구하세요.')+graph)+link('build','구성 수정하기'),btn('exam','풀이 시작'))
problem('exam','시험지 풀이',pair(ey('3번　 /　25문제'),tag('24:08 남음'))+progress(12)+q+ink+sheet+field('답안','12')+pair(link('pen','필기 도구'),link('review','전체 답안 확인')),btn('endexam','시험 종료 전 확인'))
add('report','채점 결과',ey('수학 탐구반　·　제출 완료')+big('이차함수 연습 과제')+summary+row('answer','03　함숫값 구하기','내 답 −6　·　정답 12','notes')+row('stats','풀이 분석','','graph'),btn('wrong','틀린 문제 복습하기'))
add('stats','풀이 분석',summary+h('개념별 정답률')+line('함숫값 구하기','50%')+progress(50)+line('그래프 해석','100%')+progress(100)+row('answer','틀린 문항 해설','3번','learn'),btn('weak','약점 연습하기'))
add('wrong','오답 노트',tabs('오늘|이번 주|이번 달|기간 선택',1)+soft(ey('이번 주　·　미해결')+num('3문제')+p('약 8분이면 다시 풀 수 있어요.')+btn('mode','다시 풀기'))+pair(h('개념별 오답'),link('period','기간 선택'))+row('answer','함숫값 구하기','이차함수　·　2문제','graph')+row('answer','나머지정리','다항식　·　1문제','learn')+row('weak','복습 코스','','course'))
add('weak','약점 복습',ey('복습 코스　01')+big('음수를 대입할 때의 부호')+progress(33)+row('answer','1　해설 읽기','완료','check')+row('solve','2　다시 풀기','틀린 문제 2개','notes')+row('work','3　비슷한 문제 연습','단원 문제집','learn'),btn('solve','복습 시작하기'))
modal('period','복습 기간',pair(big('2026년 6월'),sm('‹　　›'))+days(30)+line('기간','6월 8일 – 6월 10일'),btn('weak','복습할 3문제 보기'))
add('tools','학습 도구',row('quick','필기 노트','손으로 계산하거나 메모하기','notes')+row('graph','그래프 탐색기','함수식과 좌표 비교','graph')+row('timer','집중 타이머','시간을 정해 연습하기','timer')+row('focus','집중 모드','학습 중 방해 줄이기','play')+muted('웹 필기 노트는 영구 저장되지 않아요.'))
modal('quick','필기 노트 열기',ink+sheet+p('웹에서 그린 필기는 영구 저장되지 않습니다. 탭을 닫기 전에 필요한 내용을 따로 보관하세요.'),btn('pad','열기'))
problem('pad','필기 노트',pair(tag('웹 · 임시 필기'),sm('1쪽'))+div('lines',scribble+graph+math(curve)),ink+pair(link('pen','필기 도구'),link('clearpad','모두 지우기')))
modal('pen','필기 도구',h('펜 색상')+ink+h('선 굵기')+tabs('1 px|2 px|4 px|6 px',1)+sheet+sw('줄 표시','노트 배경에 줄을 표시해요'),btn('pad','노트로 돌아가기'))
problem('graph','그래프 탐색기',pair(ey('함수 1'),link('graphs','예제 불러오기'))+card(plot)+field('함수식','(x − 2)² − 1',icon('add'))+sw('좌표축','원점과 축 표시')+sw('격자','눈금 표시')+sw('뷰 고정','이동과 확대 잠금',false),stub('그래프에 반영하기'))
modal('graphs','예제 불러오기',find('함수 예제 검색')+['일차함수　 y = 2x + 1','이차함수　 y = x²','지수함수　 y = 2ˣ','로그함수　 y = log x','미분　 f′(x)'].map(t=>row('graph',t,'','graph')).join(''))
problem('timer','집중 타이머',tabs('타이머|스톱워치')+clock('18:00','25분 중 남은 시간')+pair(link('endtimer','종료 화면'),sm('7분 집중했어요')),stub('일시 정지'))
problem('focus','집중 모드',ey('수학 공부에 집중하는 시간')+clock('60분','집중할 시간')+tabs('25분|45분|60분|직접',2)+sw('앱 알림 보류','집중이 끝나면 다시 표시해요'),stub('집중 시작'))
const june=pair(big('2026년 6월'),sm('‹　　 오늘　　 ›'))
const agenda=row('date','16:00　그래프 복습','30분　·　개인 일정','cal')+row('assignment','20:00　과제 미리 풀기','수학 탐구반','assign')
add('cal','학습 일정',tabLinks('일간|월간',['cal','month'],0)+june+days()+pair(h('10일 수요일'),link('month','월간 보기'))+agenda+row('history','지난 학습 보기','','course'),btn('event','＋　일정 추가'))
add('month','월간 일정',tabLinks('일간|월간',['cal','month'],1)+june+days(30)+h('6월 10일')+agenda+link('cal','일간 보기'),btn('event','일정 추가'))
modal('date','그래프 복습',tag('개인 일정')+line('날짜','6월 10일 수요일')+line('시간','16:00 – 16:30')+muted('꼭짓점과 대칭축을 찾는 문제 3개 풀기')+link('cal','목록으로'),btn('event','일정 수정하기'))
modal('event','일정 편집',tabs('개인|그룹')+field('제목','그래프 복습')+field('날짜','2026년 6월 10일',icon('cal'))+div('two',field('시작','16:00')+field('종료','16:30')),stub('일정 저장'))
add('history','학습 이력',june+days()+h('이번 주')+row('day','6월 10일　이차함수','문제 6개 · 18분','graph')+row('day','6월 9일　이차방정식','문제 8개 · 27분','notes')+row('mycourse','지난 코스 보기','','course'))
add('activity','학습 기록',stats('연속 학습','3일','최근 7일','5일')+card(ey('최근 7일　·　풀이 시간')+bars([52,71,0,0,78,39,61])+week)+row('day','오늘의 학습 상세','18분　·　6문제','cal')+row('rating','레이팅 변화','','graph')+row('badges','업적','','rank'))
modal('day','6월 10일 수요일',stats('학습 시간','18분','정답','5 / 6')+line('학습 단원','이차함수')+line('복습할 문제','1개')+progress(83),btn('wrong','오답 확인'))
add('rating','레이팅',soft(ey('최근 레이팅')+num('960')+p('첫 진단을 완료했어요.'))+h('측정 기록')+row('levelresult','첫 레벨 테스트','6월 10일　·　5 / 25','rank')+row('activity','학습 기록 보기','','graph'))
add('badges','업적 보관함',tabs('달성 4|진행 중',1)+card(ey('다음 목표')+big('꾸준한 발걸음')+line('연속 학습','3 / 7일')+progress(43))+row('badge','해답 항해','10 / 20문제','rank')+row('badge','복습의 달인','3 / 5문제','mark')+row('badge','열정 코어','80 / 100점','rank'))
modal('badge','해답 항해',soft(div('tile',icon('rank'))+big('다음 단계까지 10문제')+progress(50)+line('맞힌 문항','10 / 20'))+p('문제를 풀고 정답을 맞힐 때마다 기록이 쌓여요.'),btn('activity','학습 기록 보기'))
add('notice','공지',tabs('전체|수업|서비스')+row('post','금요일 과제 안내','수학 탐구반　·　6월 10일','alerts')+row('post','이차함수 교재 안내','수학 탐구반　·　6월 8일','learn'))
add('post','수업 공지',notice+card(row('assignment','이차함수 연습 과제','6문제','assign'))+link('notice','공지 목록'))
const findFriend=find('이름 또는 아이디 검색')
const chatEntry=div('field',sm('메시지 입력')+blue(icon('arrow')))
const groupName=ey('수학 탐구반　·　비공개')
add('friends','친구',tabLinks('대화|친구|그룹',['friends','requests','groups'],0)+findFriend+pair(h('최근 대화'),link('add','친구 추가'))+friend+row('requests','받은 친구 요청','1건','profile')+row('groups','스터디 그룹','내 그룹 2개','all'))
modal('add','친구 추가',find('학생 아이디 입력')+person('requests','최민서','minseo12','검색 결과')+p('상대방이 요청을 수락하면 대화할 수 있어요.'),stub('친구 요청 보내기'))
add('requests','친구 요청',tabs('받은 요청 1|보낸 요청 2')+card(person('friends','최민서','오늘 오후 3:20','')+div('two',div('cta alt','거절')+stub('수락')))+p('수락하면 서로 친구 목록에 추가돼요.'))
problem('chat','이서윤',ey('6월 10일 수요일')+div('bubble','오늘 같이 복습할래?')+div('bubble mine','좋아. 이차함수부터 보자.')+div('bubble','꼭짓점 찾는 문제는 어때?')+sm('오후 4:23')+link('deletechat','대화 삭제'),chatEntry)
add('groups','스터디 그룹',tabLinks('대화|친구|그룹',['chat','friends','groups'],2)+find('그룹 검색')+card(groupName+big('이차함수 연습 과제')+p('금요일 오후 8시 마감')+btn('group','탐구반 열기'))+row('group','수능 수학 스터디','4명　·　새 글 2개','profile')+row('academy','학원 정보','','learn'),btn('groupadd','＋　그룹 추가'))
modal('groupadd','그룹 추가',row('findgroup','공개 그룹 찾기','이름으로 검색하기','search')+row('join','코드로 참여','초대 코드가 있을 때','course')+row('create','새 그룹 만들기','함께 공부할 친구 초대','add'))
add('findgroup','공개 그룹 찾기',find('수학')+line('검색 결과','2개')+row('group','주말 수학 공부방','12명　·　공개','profile')+row('group','수학 문제 한 개씩','8명　·　공개','profile'))
modal('join','초대 코드로 참여',p('선생님이나 친구에게 받은 코드를 입력하세요.')+field('초대 코드','코드 입력')+muted('참여할 그룹을 먼저 확인할 수 있어요.'),stub('그룹 확인하기'))
modal('create','그룹 만들기',field('그룹 이름','수학 탐구반')+field('소개','매주 금요일 6문제씩 함께 풀어요.')+tabs('공개|비공개',1)+p('초대 코드가 있는 사람만 가입할 수 있어요.'),stub('그룹 만들기'))
add('group','수학 탐구반',pair(tag('비공개'),link('members','구성원 5명'))+soft(notice+link('assignment','과제 열기'))+row('gchat','그룹 대화','새 메시지 2개','chat')+row('notice','공지','','alerts')+row('cal','일정')+row('sharedflow','공유된 풀이','','notes')+row('share','자료 공유','','learn')+link('groups','그룹 목록'))
modal('members','구성원 5명',find('이름 검색')+['김지우','이서윤','정하준','최민서','박지민'].map((t,i)=>person('chat',t,i?'학생':'나')).join(''),btn('invite','친구 초대하기'))
modal('invite','그룹 초대',groupName+findFriend+choice('이서윤',true)+choice('최민서',false)+choice('정하준',false),stub('1명 초대'))
problem('gchat','수학 탐구반 · 5명',ey('6월 10일 수요일')+b('이서윤')+div('bubble','이번 주 과제 확인했어?')+div('bubble mine','응. 참고 자료도 올릴게!')+card(row('reader','이차함수 개념 정리','교재　·　18쪽','learn'))+link('share','자료 공유하기'),chatEntry)
modal('share','자료 공유',groupName+row('library','자료실에서 선택','','learn')+choice('이차함수 개념 정리',true)+choice('다항식 확인 평가',false)+line('공유 대상','구성원 5명'),stub('선택한 자료 공유'))
add('academy','학원 정보',soft(ey('한빛 수학　·　1학년')+big('6월 수업 현황')+days())+row('attendance','출석 현황','이번 달 4회 출석','cal')+row('consult','상담 기록','최근 6월 3일','chat')+row('payment','납부 내역','6월 기록 확인','assign')+p('계정 권한에 따라 볼 수 있는 항목이 달라요.'))
add('attendance','출석 현황',june+days(30)+stats('출석','4회','결석','0회')+line('6월 10일','출석　16:00')+line('6월 8일','출석　15:58'))
add('consult','상담 기록',ey('6월 3일　·　학습 상담')+big('다음 시험 준비하기')+p('음수 제곱 계산과 그래프의 평행이동을 매주 한 번씩 복습하기로 했어요.')+row('wrong','복습할 문제 보기','','notes')+muted('상담 내용은 권한이 있는 계정만 수정할 수 있어요.'))
add('payment','납부 내역',ey('한빛 수학　·　기록 열람')+tabs('전체|이번 달')+card(pair(big('6월 수업료'),tag('납부 완료'))+line('기록일','6월 1일')+line('금액','150,000원'))+line('5월 수업료','납부 완료')+p('학원에서 기록한 내역만 표시됩니다.'))
add('market','마켓플레이스',find('교재, 코스, 문제세트 검색')+tabs('전체|코스|시험지|문제집')+pair(h('학습 자료'),link('filter','필터 열기'))+card(tag('수능 심화')+big('30번 너머 · 종합')+p('고2–3　·　6문제　·　무료')+btn('sample','문제 미리보기',true))+row('listing','이차함수 완성','코스　·　4단계','course')+row('listing','공통수학 1 개념','교재　·　42쪽','learn')+link('library','보유 자료 보기'))
modal('filter','자료 필터',h('학년')+tabs('전체|중학|고등',2)+h('난이도')+tabs('전체|기본|심화',2)+h('정렬 기준')+choice('최근 등록순',true)+choice('이름순',false),btn('market','선택한 조건 적용'))
add('listing','자료 상세',bookCover('이차함수 완성')+line('분류','코스 · 고1')+line('수강료','무료')+p('꼭짓점과 축을 직접 찾고 단원 평가까지 풀어보세요.')+row('detail','학습 순서 미리보기','','course'),stub('내 코스에 추가'))
modal('sample','문제집 미리보기',ey('수능 심화　·　6문제')+big('30번 너머 · 종합')+p('여러 개념을 함께 사용하는 고난도 문항입니다.')+line('01','함수의 교점')+line('02','수열의 규칙')+line('03','정적분과 넓이')+line('04 – 06','복합 추론'),btn('hard','심화 문제집 열기'))
add('arena','수학 대결',soft(ey('1 대 1 대결')+big('같은 문제로 겨뤄 보세요')+p('서로의 답은 종료 후 확인할 수 있어요.')+btn('ready','빠른 대결 시작'))+row('room','방 코드로 참가','','course')+row('rank','대결 순위','','rank')+h('최근 대결')+row('result','이차함수　·　5문제','6월 9일　·　승리','check'))
modal('room','방 코드로 참가',field('방 코드','코드 입력')+p('친구에게 받은 방 코드를 확인하세요.'),stub('입장하기'))
add('ready','대결 준비',ey('공통수학 1　·　이차함수')+soft(pair(div('avatar','나')+b('지우'),b('VS')+div('avatar','윤')+b('서윤')))+line('제한 시간','5분')+line('문제 수','5개')+line('상대 상태','준비 완료'),btn('match','준비 완료'))
problem('match','실시간 대결',pair(tag('3 / 5문제'),b('02:48 남음'))+progress(60)+stats('나','2점','상대','1점')+q+sheet,field('정답','12')+btn('result','답안 제출'))
add('result','대결 결과',soft(ey('승리')+num('4　:　3')+line('지우','서윤'))+h('문항별 결과')+row('answer','3번　함숫값 구하기','정답 12　·　28초','check')+row('rank','순위 확인','','rank'),btn('ready','다시 대결'))
add('rank','대결 순위',tabs('이번 주|전체')+soft(pair(b('내 순위　8위'),blue('1,240점')))+['이서윤','정하준','최민서','박지민'].map((v,i)=>line((i+1)+'위　'+v,(1560-i*60)+'점')).join('')+link('arena','대결로 돌아가기'))
add('profile','내 프로필',pair(div('flex',div('avatar','지')+big('김지우')),link('editprofile','편집'))+line('아이디','jiwoo10')+line('학교','한빛고등학교')+line('학년','1학년')+line('학습 과목','공통수학 1')+h('계정 관리')+row('passwd','비밀번호 변경','','profile')+row('settings','학습 환경','','settings')+pair(link('logout','로그아웃'),link('deleteaccount','회원탈퇴')))
add('passwd','비밀번호 변경',field('현재 비밀번호','••••••••••••',icon('eye'))+field('새 비밀번호','새 비밀번호 입력',icon('eye'))+p('영문과 숫자를 포함해 12~20자로 입력하세요.')+field('새 비밀번호 확인','한 번 더 입력',icon('eye')),stub('비밀번호 변경'))
add('editprofile','프로필 편집',pair(div('avatar','지'),blue('사진 변경'))+field('이름','김지우')+field('학교','한빛고등학교')+div('two',field('학년','1학년')+field('과목','공통수학 1'))+field('이메일','jiwoo@example.com'),stub('저장하기'))
add('settings','설정',ey('학습 환경')+sw('교재 페이지 보기','한 페이지씩 넘겨서 읽어요.')+sw('모바일 간편풀이','한 화면에 한 문제씩 표시해요.')+h('알림')+sw('모든 알림','수업과 친구 소식을 받아요.',false)+h('앱 정보')+row('license','오픈소스 라이선스','','learn')+link('profile','프로필로 돌아가기'))
add('license','오픈소스 라이선스',find('패키지 검색')+ey('AIFlow　·　학생용')+['Flutter','Dart','Material Icons','http','shared_preferences'].map((t,i)=>line(t,i===2?'Apache 2.0':'BSD · 3항')).join('')+link('settings','설정으로'))
modal('logout','로그아웃할까요?',p('이 기기에서 학습을 계속하려면 다시 로그인해야 합니다.')+div('hint','저장되지 않은 필기는 사라질 수 있어요.'),btn('login','로그아웃')+btn('profile','취소',true))

// Conditional states keep stable IDs after the original set of 121 screens.
function confirmAction(id,title,reason,done,parent) {
 modal(id,title,p(reason),btn(parent,'취소')+div('destructive',done))
}
confirmAction('clearpad','필기를 모두 지울까요?','이 페이지의 모든 획이 사라져요. 필요한 내용은 먼저 따로 보관하세요.','모두 지우기','pad')
modal('endtimer','집중 시간이 끝났어요',ey('타이머 완료')+num('25분')+p('잠시 쉬었다가 다음 공부를 시작하세요.'),btn('timer','타이머로 돌아가기')+link('tools','학습 도구'))
modal('endexam','시험을 종료할까요?',line('작성한 답안','25 / 25')+p('종료 후에는 답안을 바꿀 수 없어요.'),btn('report','종료하고 채점하기')+link('exam','답안 다시 확인'))
confirmAction('deletecourse','코스를 삭제할까요?','이차함수 완성 코스를 삭제하면 되돌릴 수 없습니다.','코스 삭제','manage')
confirmAction('deletechat','대화를 삭제할까요?','이서윤 님과의 대화를 목록에서 삭제합니다.','대화 삭제','chat')
modal('deleteaccount','회원탈퇴',p('계정을 삭제하면 되돌릴 수 없습니다. 계속하려면 현재 비밀번호를 확인해 주세요.')+field('현재 비밀번호','비밀번호 입력',icon('eye')),btn('profile','계정 유지하기')+div('destructive','계정 삭제'))
confirmAction('transfer','관리자 권한을 넘길까요?','수학 탐구반의 새 관리자는 정하준 님입니다. 권한을 넘기면 내 관리 기능이 제한됩니다.','관리자 양도','members')
confirmAction('remove','멤버를 내보낼까요?','정하준 님이 수학 탐구반의 자료와 대화에 접근할 수 없게 됩니다.','그룹에서 내보내기','members')
add('sharedflow','공유된 풀이',groupName+q+sheet+solution,btn('work','원본 문제 열기'))
add('sharederror','공유된 풀이',div('plain',big('문제를 불러오지 못했어요')+p('네트워크 상태를 확인한 뒤 다시 시도하세요.'))+link('group','그룹으로 돌아가기'),btn('sharedflow','다시 시도'))
auth('loginerror','학생 로그인',field('아이디 또는 이메일','jiwoo10')+field('비밀번호','••••••••',icon('eye'))+div('hint','아이디 또는 비밀번호가 일치하지 않아요. 입력한 내용을 확인해 주세요.')+btn('login','다시 입력하기')+link('signup','회원가입'))
add('emptywork','배정된 과제',tabLinks('진행 중 0|제출 완료 2',['emptywork','assign'],0)+div('resume',icon('check')+big('남은 과제가 없어요')+p('새로 배정된 과제는 여기에 표시됩니다.')+link('assign','지난 제출 내역 확인')),btn('home','오늘의 학습으로'))
