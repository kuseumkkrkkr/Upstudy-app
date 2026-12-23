;(()=>{
  // Memory-only teaching examples. Every action below works without credentials.
  const pane=x=>'<div class="panel">'+esc(x)+'</div>'
  const go=(id,t)=>'<button type="button" data-to="t_'+id+'">'+esc(t)+'</button> '
  const field=(n,l,v='',type='text')=>'<label>'+esc(l)+'<input type="'+type+'" autocomplete="off" name="'+n+'" maxlength="100" value="'+esc(v)+'"></label>'
  const pick=(n,l,list,chosen)=>'<label>'+esc(l)+'<select name="'+n+'">'+list.map(x=>'<option '+(x===chosen?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
  const date='2026-04-08'
  const page=(keys,render)=>{
    for(const key of keys.split(' ')){
      const id='t_'+key
      if(live[id])continue
      live[id]=(root,s)=>{
        function draw(){
          const actions=[]
          const val=n=>root.querySelector('[name="'+n+'"]').value.trim()
          const msg=t=>{root.querySelector('output').textContent=t}
          const act=(text,fn,p=false)=>'<button type="button" data-z="'+(actions.push(fn)-1)+'" class="'+(p?'primary':'')+'">'+esc(text)+'</button> '
          const open=n=>show('t_'+n)
          root.innerHTML=render({key,act,val,open,draw,msg,root,s})+'<output role="status"></output>'
          root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>actions[+b.dataset.z]())
        }
        draw()
      }
    }
  }
  const jobs={course_new:'코스 설계',exam:'시험지 만들기',bank:'보유 문항',docs:'문서함 열기',courses:'코스 관리',groups:'그룹 운영',ops:'운영 기록'}
  page('home find make ready check',({key,root})=>{
    const subset={make:[0,3],ready:[3,5],check:[5,7]}[key]||[0,7]
    root.oninput=e=>{
      let count=0
      root.querySelectorAll('[data-job]').forEach(b=>{b.hidden=!b.textContent.includes(e.target.value.trim());if(!b.hidden)count++})
      root.querySelector('output').textContent=count?count+'개 작업':'다른 단어로 검색해 보세요.'
    }
    return field('q','작업 찾기','','search')+Object.entries(jobs).slice(...subset).map(([k,t])=>'<p data-job>'+go(k,t)+'</p>').join('')+go('menu','제작 및 관리')
  })
  page('auth signup_error docs_error ac_error',({key})=>({
    auth:go('home','인증 확인 완료')+go('login','로그인 필요'),
    signup_error:go('signup','가입 정보 다시 확인'),
    docs_error:go('docs','다시 시도'),ac_error:go('groups','그룹 관리')
  }[key]))
  page('home_menu menu drawer bottom profile_menu settings slash types',({s})=>{
    const links=s.actions.filter(a=>a.includes('>')).map(a=>{const [l,k]=a.split('>');return go(k.slice(2),l.replaceAll('_',' '))})
    return '<div class="flex">'+links.join('')+'</div>'
  })
  const books=['이차함수의 그래프','지수와 로그','확률 실험']
  const folders=['공통수학','대수','미분류']
  const tests=['이차함수 단원평가','공통수학 진단']
  const qs=['이차함수의 꼭짓점은?','두 근의 합은?','y절편의 값은?']
  const tags=['꼭짓점','근과 계수','절편']
  let book=0,question=0,filter='',mode='텍스트',exam=tests[0],level=tests[1]
  page('docs folders bankbooks',({root,act,open})=>{
    root.oninput=()=>{
      const q=root.querySelector('input').value.trim(),f=root.querySelector('select').value
      let count=0
      root.querySelectorAll('[data-index]').forEach((el,i)=>{
        el.hidden=!(books[i]+folders[i]).includes(q)||(f!=='전체'&&folders[i]!==f)
        if(!el.hidden)count++
      })
      root.querySelector('output').textContent=count?'교재 '+count+'개':'표시할 교재가 없습니다.'
    }
    return field('q','교재명, 태그, 폴더 검색','','search')+pick('folder','분류',['전체',...folders])+books.map((x,i)=>'<p data-index>'+act(x,()=>{book=i;open('doc')})+'</p>').join('')+go('guide','문서함 사용방법')
  })
  page('guide doc',()=>pane(books[book]+' · '+folders[book]+' · '+[12,18,9][book]+'쪽 · 권한 참조')+go('read','교재 보기 모듈에 연결')+go('docs','다른 교재 선택'))
  const questionDate=i=>'2026-04-0'+(8-i)
  page('bank tree questions tray',({act,open,key})=>{
    const items=qs.map((x,i)=>{
      const name=mode==='날짜'?questionDate(i):mode==='해시태그'?'#'+tags[i]:x
      if(key==='tray'?i!==0:!name.includes(filter))return ''
      return act(x+' · #'+tags[i],()=>{question=i;open('selected')})
    }).join('')
    return (key==='tray'?pane('임시저장 · 비공개'):pane(filter||'전체 자료')+go('filter','검색 조건'))+(items||pane('일치하는 문항이 없습니다.'))+go('bankbooks','교재')+go('bankexams','시험지')+go('tray','임시저장함')
  })
  page('filter searchtag searchdate',({act,key,val,open,draw})=>pick('kind','검색 기준',['텍스트','해시태그','날짜'],key==='searchtag'?'해시태그':key==='searchdate'?'날짜':mode)+field('q','검색어',key==='searchdate'?date:key==='searchtag'?'꼭짓점':filter)+act('적용',()=>{filter=val('q');mode=val('kind');open('questions')},true)+act('초기화',()=>{filter='';mode='텍스트';open('bank')}))
  page('selected problemview',()=>pane('y = (x − 2)² + 1 · '+qs[question]) +pane('정답 · '+['(2, 1)','실근 없음','5'][question])+go('solve','문제 풀이 모듈')+go('questions','선택 해제'))
  page('pickproblem',({act,open})=>qs.map((x,i)=>act(x,()=>{question=i;open('problemview')})).join(''))
  page('bankexams pickexam picklevel',({act,key,open})=>tests.map(x=>act(x,()=>{if(key==='picklevel')level=x;else exam=x;open(key==='picklevel'?'level':'test')})).join(''))
  // Read the current paper and authored blocks through their local preview renderers.
  const preview=k=>{
    const box=document.createElement('div')
    live[k](box,data[k])
    return Array.from(box.querySelectorAll('.panel'),p=>p.textContent)
  }
  let index=0
  page('layout vertical four two slider stats',({key,act,draw})=>{
    const rows=preview('t_paper'),count=({four:4,two:2,slider:1})[key]||rows.length||1
    if(index>=rows.length)index=0
    const set=i=>{index=i;draw()}
    return go('vertical','세로형')+go('four','4개')+go('two','2개')+go('slider','슬라이더형')+
      (key==='stats'?pane('총 '+rows.length+'문제 · 객관식 '+rows.length+'개'):rows.length?
       '<div style="display:grid;grid-template-columns:repeat('+(count===4?2:1)+',1fr);gap:5px">'+rows.slice(index,index+count).map(pane).join('')+'</div>'+
       (index?act('이전',()=>set(Math.max(0,index-count))):'')+(index+count<rows.length?act('다음',()=>set(index+count)):''):pane('먼저 문제를 담으세요.'))+go('exam','시험지 편집')
  })
  let settings={name:'이차함수 완성',difficulty:'중',ovr:70,tags:['이차함수'],review:true}
  page('options tags',({val,act,root,msg,draw})=>field('name','코스 제목',settings.name)+pick('difficulty','난이도',['하','중하','중','중상','상'],settings.difficulty)+field('ovr','목표 OVR',settings.ovr,'number')+
    '<label><input type="checkbox" '+(settings.review?'checked':'')+'> 오답 복습 자동 삽입</label>'+field('tags','핵심 태그 · 쉼표로 최대 3개',settings.tags.join(', '))+
    act('옵션 저장',()=>{
      const tags=[...new Set(val('tags').split(',').map(t=>t.trim()).filter(Boolean))]
      if(!val('name')||!val('ovr')||+val('ovr')<0||tags.length>3)return msg('제목, 목표 점수와 태그 수를 확인하세요.')
      settings={name:val('name'),difficulty:val('difficulty'),ovr:+val('ovr'),tags,review:root.querySelector('[type=checkbox]').checked}
      draw();msg('저장했어요. '+settings.name+' · 목표 '+settings.ovr)
    },true)+go('read','교재 보기')+go('solve','문제 풀이')+go('test','시험지 풀이')+go('level','레벨 테스트'))
  const conditions={}
  page('read solve test level',({key,val,act,msg})=>{
    const [title,target,fields]={
      read:[books[book],'docs',['시작 페이지','종료 페이지','최소 학습 시간(분)']],
      solve:[qs[question],'pickproblem',['출제 수','이수 정답률(%)']],
      test:[exam,'pickexam',['최소 시험 시간(분)','이수 정답률(%)']],
      level:[level,'picklevel',['최소 테스트 시간(분)','판정 기준 정답률(%)']]
    }[key]
    const values=conditions[key]||({read:[3,7,10],solve:[5,80],test:[15,80],level:[10,70]})[key]
    return pane(settings.name+' · '+title)+go(target,'자료 변경')+fields.map((x,i)=>field('v'+i,x,values[i],'number')).join('')+act('이수 조건 저장',()=>{
      const values=fields.map((x,i)=>Number(val('v'+i)))
      if(values.some(x=>x<1||!Number.isInteger(x))||(key==='read'?values[1]<values[0]||values[1]>[12,18,9][book]:values[1]>100))return msg('페이지 범위와 양의 정수, 정답률 상한 100을 확인하세요.')
      conditions[key]=values;msg('저장 완료 · '+title)
    },true)+go('options','코스 상세 옵션')
  })
  let list=['이차함수 완성','미분 기초','수열의 합'],selected=new Set()
  page('view batch batchdelete delete',({key,act,draw,open,root})=>{
    if(key==='delete'||key==='batchdelete'){
      const targets=key==='delete'?list.slice(0,1):[...selected]
      return pane(targets.join(' · ')||'선택한 코스가 없습니다.')+act('체험 목록에서 삭제',()=>{list=list.filter(x=>!targets.includes(x));selected.clear();open('batch')})+go('batch','유지하기')
    }
    return act('제목순 정렬',()=>{list.sort((a,b)=>a.localeCompare(b,'ko'));draw()})+list.map(x=>act((selected.has(x)?'✓ ':'')+x,()=>{if(selected.has(x))selected.delete(x);else selected.add(x);draw()})).join('')+pane(selected.size+'개 선택')+go('batchdelete','선택 코스 검토 후 삭제')
  })
  const students=['학생 1','학생 2','학생 3'], selectedKids=new Set(students)
  let kid=0,homework='이차함수의 그래프',assignments=[]
  page('members analysis rooms to_course to_book',({key,act,draw,open})=>{
    const choosing=key.startsWith('to_')
    return students.map((name,i)=>act((choosing&&selectedKids.has(name)?'✓ ':'')+name,()=>{
      if(!choosing){kid=i;open(key==='rooms'?'dm':'report');return}
      if(selectedKids.has(name))selectedKids.delete(name);else selectedKids.add(name)
      draw()
    })).join('')+(choosing?pane(selectedKids.size+'명 선택')+act('전체 선택',()=>{students.forEach(x=>selectedKids.add(x));draw()})+(selectedKids.size?go(key==='to_course'?'send_course':'send_book','선택한 학생에게 계속'):''):go('room','그룹스터디 단체채팅'))
  })
  const assign=(name,date)=>assignments.push({name,date,to:[...selectedKids]})
  page('send_course send_book',({key,act,open})=>{
    if(!selectedKids.size)return go(key==='send_book'?'to_book':'to_course','받을 학생 선택')
    return pane([...selectedKids].join(' · '))+(key==='send_book'?books:[settings.name,'미분 기초']).map(x=>act(x,()=>{
      if(key==='send_book'){homework=x;open('due')}else{assign(x,'2026-04-22');open('timetable')}
    })).join('')
  })
  page('due',({val,act,open,msg})=>pane(homework+' · '+selectedKids.size+'명')+field('due','마감일','2026-04-10','date')+
    act('숙제 전달',()=>{if(!val('due')||!selectedKids.size)return msg('날짜와 학생을 선택하세요.');assign(homework,val('due'));open('timetable')},true)+go('to_book','받을 학생 선택'))
  page('timetable',({act,draw})=>assignments.map((a,i)=>{
    const move=n=>{a.date=new Date(Date.parse(a.date)+n*86400000).toISOString().slice(0,10);draw()}
    return pane(a.name+' · '+a.date+' · '+a.to.join(', '))+act('하루 줄이기',()=>move(-1))+act('하루 늘리기',()=>move(1))+act('삭제',()=>{assignments.splice(i,1);draw()})
  }).join('')+go('to_course','코스 배정')+go('to_book','숙제 전달'))
  const statuses=['출석','출석','결석'],scores=[92,80,74]
  page('academy attend pay consult summary report',({act,open,key,draw,root})=>{
    if(key==='report')return pane(students[kid]+' · 평균 '+scores[kid]+'점 · '+statuses[kid])+pane(assignments.filter(a=>a.to.includes(students[kid])).map(a=>a.name+' · '+a.date).join(' / ')||'새 배정 없음')+go('dm','개인채팅')+go('analysis','학생 선택')
    const rows=students.map((x,i)=>act(x+' · '+({
      attend:statuses[i],pay:i<2?'수업료 100,000원 납입 완료':'미납',consult:['4월 8일 · 풀이 기록 복습','4월 9일 · 대칭축 연습','상담 이력 없음'][i],summary:scores[i]+'점 · '+tags[i]
    }[key]||statuses[i]+' · '+scores[i]+'점'),()=>{kid=i;open('report')})).join('')
    if(key==='attend')root.onchange=e=>{root.querySelector('output').textContent=e.target.value+'요일 · '+(['출석, 출석, 지각','출석, 결석, 출석','출석, 출석, 결석','결석, 출석, 출석','출석, 출석, 출석'][e.target.selectedIndex]);root.querySelector('[data-today]').hidden=e.target.value!=='수'}
    return (key==='attend'?pick('dow','요일',['월','화','수','목','금'],'수'):'')+'<div data-today>'+pane('4월 8일 · 출석 2 / 3명 · 납입 2 / 3명')+rows+'</div>'+go('attend','출석부')+go('pay','수납·납입')+go('consult','상담 이력')+go('summary','학생별 요약')
  })
  const conversations=new Map()
  const thread=name=>{if(!conversations.has(name))conversations.set(name,[]);return conversations.get(name)}
  let friends=['체험 학생 1'],peer=friends[0]
  page('social',({act,open,draw,val,msg})=>field('nickname','예시 닉네임','함수친구')+act('친구 추가',()=>{const x=val('nickname');if(!x||friends.includes(x))return msg('다른 닉네임을 입력하세요.');friends.push(x);draw()})+friends.map((x,i)=>pane(x)+act('채팅',()=>{peer=x;open('chat')})+act('친구 삭제',()=>{friends.splice(i,1);draw()})).join(''))
  page('chat dm room',({key,val,act,draw,msg})=>{
    const name=key==='room'?'함수 탐구반':key==='dm'?students[kid]:peer
    const log=thread(key+name)
    return '<b>'+esc(name)+'</b>'+(log.map(pane).join('')||pane('아직 메시지가 없습니다.'))+field('text','메시지 입력')+act('전송',()=>{if(!val('text'))return msg('메시지를 입력하세요.');log.push('나 · '+val('text'));draw()},true)+(key==='chat'?go('chatcourse','코스 링크 보내기')+go('social','친구 목록'):go('rooms','채팅 목록'))
  })
  page('chatcourse',({act,open})=>[settings.name,'미분 기초'].map(x=>act(x,()=>{thread('chat'+peer).push('코스 공유 · '+x);open('chat')})).join(''))
  let day=date,start='16:00',end='17:00',events=[]
  page('ops day month start end events opsdate entrydate',({key,act,open,draw,msg,val})=>{
    const calendar=field('day','날짜',day,'date')
    if(key==='entrydate'||key==='opsdate')return calendar+act('확인',()=>{if(val('day')){day=val('day');open(key==='entrydate'?'entry':'day')}})
    const month=key==='month'
    return go('finance','재무')+go('day','일간')+go('month','월간')+calendar+field('name','일정명','함수 탐구반')+field('start','시작 시간',start,'time')+field('end','종료 시간',end,'time')+act('일정 저장',()=>{
      if(!val('day')||!val('name')||!val('start')||val('end')<=val('start'))return msg('제목과 날짜를 입력하고 종료 시각을 시작보다 늦게 설정하세요.')
      day=val('day');start=val('start');end=val('end');events.push({day,start,end,name:val('name')});open('events')
    },true)+act('선택한 기간 보기',()=>{if(val('day')){day=val('day');draw()}})+events.map((x,i)=>!x.day.startsWith(day.slice(0,month?7:10))?'':pane(x.day+' · '+x.name+' · '+x.start+'~'+x.end)+act('삭제',()=>{events.splice(i,1);draw()})+act('ICS 내보내기',()=>msg(x.name+' · 체험에서는 캘린더 파일을 만들지 않아요.'))).join('')
  })
  page('toc booksearch',({act,root,open,key})=>{
    root.oninput=e=>root.querySelectorAll('[data-row]').forEach(b=>b.hidden=!b.textContent.includes(e.target.value))
    return (key==='booksearch'?field('q','교재 안에서 찾기','','search'):'')+preview('t_preview').map(x=>'<p data-row>'+act(x,()=>open('preview'))+'</p>').join('')
  })
  page('profile leave store',({key,act,msg})=>key==='store'?pane('체험 포인트 · 충전 및 구매 불가')+act('보유 상품 확인',()=>msg('보유한 상품이 없습니다.')):key==='leave'?pane('체험에서는 탈퇴가 실행되지 않습니다.')+go('settings','취소'):pane('체험 교사 · teacher01')+act('계정 정보 확인',()=>msg('실제 계정 정보는 표시하지 않아요.'))+go('settings','설정'))
})()
