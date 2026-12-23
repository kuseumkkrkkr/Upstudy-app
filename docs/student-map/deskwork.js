// Supplementary desk notes. The form and all mutations stay in the main column.
const deskWork=(()=>{
 const tips=Object.create(null)
 function note(keys,symbol,title,tip,links){
   const item={symbol,title,tip,links:links.split(' ')}
   for(const key of keys.split(' '))tips['t_'+key]=item
 }
 note('auth login signup signup_error autherror','profile','교사 계정','연습용 정보로 로그인과 가입 절차를 살펴보세요. 실제 비밀번호는 입력하지 마세요.','login signup')
 note('home make ready check find home_menu menu bottom drawer','cal','수업 준비 순서','이번 수업에서 확인할 개념을 정하고, 설명할 교재와 풀어 볼 문항을 함께 준비하세요.','docs exam groups')
 note('docs folders guide doc docs_error bank tree questions selected bankbooks bankexams filter tray','mark','자료 정리','단원과 난이도를 제목에 넣으면 다음 수업에서 같은 유형의 문제를 찾기 쉬워요.','bank papers book')
 note('exam search searchtext searchtag searchdate hits set manual manual_error','notes','출제 점검','보기 5개를 각각 대입해 정답이 하나인지 확인하세요. 자주 하는 계산 실수를 오답에 반영해 보세요.','manual bank paper')
 note('paper item layout vertical four two slider stats saved papers reopen','eye','배치 점검','긴 수식과 그림은 한 면에 두 문항씩 배치해 보세요. 풀이를 쓸 공간도 확인하세요.','layout stats papers')
 note('assign assignerror assigned results','assign','과제 확인','배정할 학생과 시험지 제목을 대조하세요. 배정 후에는 제출 현황에서 응답 여부를 확인할 수 있어요.','paper results report')
 note('courses view batch batchdelete delete course_new course_edit options tags','course','코스 설계','완료 기준을 먼저 정하세요. 공개 전에는 각 모듈에 자료가 연결됐는지 살펴보세요.','modules options groups')
 note('modules module read solve pickproblem problemview test pickexam level picklevel','course','학습 순서','개념 읽기, 예제 풀이, 확인 시험 순으로 구성하고 각 단계에 알맞은 자료를 골라 보세요.','docs bank papers')
 note('groups groupnew lock share group qr members lesson','profile','그룹 준비','학생을 초대한 뒤 멤버 명단에서 참여 여부를 확인하고 첫 수업을 공지하세요.','members notices timetable')
 note('notices notice_new notice_edit notice notice_del timetable','alerts','공지 작성 요령','수업 날짜와 준비물을 첫 줄에 적으세요. 학생 화면에서 마감일이 잘 보이는지 확인하세요.','notice timetable lesson')
 note('to_course send_course to_book send_book due analysis report','graph','학생별 학습','학생별 기록을 보고 어려워하는 단원의 교재나 보충 코스를 선택하세요.','report to_course to_book')
 note('rooms room dm social chat chatcourse','chat','대화 상대 확인','전체 공지는 그룹에 남기고 학생별 피드백은 개인 대화로 전달하세요.','rooms members notices')
 note('academy attend pay consult summary ac_error','profile','학생별 기록','출석과 상담 기록을 학생별로 대조하세요. 상담 메모는 다음 수업에서 확인할 내용 위주로 남겨 보세요.','attend consult summary')
 note('ops finance entry entrydate ledger opsdate','cal','장부 대조','조회 기간을 맞춘 뒤 수입과 지출을 구분하세요. 날짜와 금액이 같은 항목은 중복 여부를 살펴보세요.','finance ledger pay')
 note('day month start end events','cal','수업 일정','수업 시작과 종료 시간을 정하고 저장된 일정에 겹치는 수업이 있는지 확인하세요.','day month events')
 note('store book bookedit slash types body title sub math image question graph line preview toc booksearch','learn','교재 구성','소주제마다 예제 하나와 확인 문제를 짝지어 보세요. 학생 화면에서 수식과 그림의 크기도 확인하세요.','toc preview docs')
 note('profile_menu settings profile leave','settings','계정 관리','계정 변경 전 작성 중인 교재와 시험지를 저장했는지 확인하세요.','profile docs papers')
 const inactive={symbol:'notes',title:'현재 사용 가능한 제작 도구',tip:'이 기능은 비활성 상태예요. 보유 문항을 고르거나 객관식 문항을 직접 작성해 시험지를 구성할 수 있어요.',links:['manual','bank','paper']}
 const paths={
   login:'교사 로그인',signup:'교사 회원가입',docs:'문서함',exam:'시험지 제작',groups:'그룹 관리',bank:'보유 문항',papers:'저장한 시험지',book:'교재 작성',manual:'객관식 문항 작성',paper:'시험지 미리보기',layout:'레이아웃 조절',stats:'문항 통계',results:'과제 제출 현황',report:'학생별 학습 분석',modules:'모듈 구성',options:'코스 상세 옵션',members:'멤버 목록',notices:'공지사항',timetable:'수업 시간표',notice:'공지 미리보기',lesson:'수업',to_course:'코스 받을 학생 선택',to_book:'숙제 받을 학생 선택',rooms:'그룹 채팅 목록',attend:'출석부',consult:'상담 이력',summary:'학생별 요약',finance:'재무',ledger:'회계 항목',pay:'수납·납입',day:'일간 일정',month:'월간 일정',events:'저장한 일정',toc:'교재 목차',preview:'학생 화면 미리보기',profile:'프로필',p_reset:'조회 종료',p_login:'접속 화면으로',p_picker:'자녀 선택'
 }
 const samples={
   p_dashboard:['공통수학 3개 완료','다항식 제출 · 이차함수 미제출'],
   p_empty:['학습 기록 없음','배정된 과제가 없어요.'],
   p_submitted:['대수 2개 완료','수열 제출 · 남은 과제 없음'],
   p_outstanding:['기하 1개 완료','미제출 1건 · 제출 0건'],
   p_no_courses:['코스 기록 없음','명제 제출 · 집합 미제출'],
   p_no_assignments:['공통수학 2개 완료','배정된 과제가 없어요.']
 }
 function panel(key,symbol,title,tip,caption,example,links){
   const buttons=links.filter(k=>k!==key).map(k=>
     '<button type="button" data-to="'+(k.startsWith('p_')?k:'t_'+k)+'">'+paths[k]+icon('next')+'</button>').join('')
   return '<div class="deskwork"><div class="dw-title">'+icon(symbol)+esc(title)+'</div>'+
     '<div class="dw-tip">'+esc(tip)+'</div>'+
     '<div class="dw-example"><div>'+esc(caption)+'</div>'+esc(example)+'</div>'+
     (buttons?'<div class="dw-nav">'+buttons+'</div>':'')+'</div>'
 }
 return function deskWork(s){
   const k=s.k
   if(s.role==='학부모'){
     const sample=samples[k]
     if(sample)return panel(k,'eye','읽기 전용','연결된 자녀의 기록만 볼 수 있어요. 과제 제출과 수정은 학생 화면에서 진행해 주세요.','조회 예시 · '+sample[0],sample[1],['p_picker','p_reset'])
     const picking=k==='p_picker'||k==='p_loading'
     return panel(k,'profile',picking?'자녀별 조회':'안전한 접속',picking?'다른 자녀를 선택하면 이전 자녀의 기록은 숨겨져요.':'발급받은 접속 코드는 다른 사람과 공유하지 마세요. 여기서는 연습용 코드만 사용하세요.','확인 사항',s.context[0],picking?['p_reset']:['p_login'])
   }
   if(s.role!=='교사')return ''
   const key=k.slice(2)
   const item=tips[k]||inactive
   return panel(key,item.symbol,item.title,item.tip,item===inactive?'설계 예시':'화면 예시',s.context[1],item.links)
 }
})()
