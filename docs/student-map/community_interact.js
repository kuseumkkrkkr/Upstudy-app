// Student-side exercises. Everything belongs to this open gallery only.
;(()=>{
  const ui=(ids,render)=>{
    for(const id of ids.split(' ')){
      if(live[id] || (typeof demos!=='undefined' && demos[id]))continue
      live[id]=root=>{
        root.replaceChildren()
        const el=(tag,text='',parent=root)=>{
          const node=document.createElement(tag)
          node.textContent=text
          parent.append(node)
          return node
        }
        const row=()=>{const n=el('div');n.className='flex';return n}
        const info=text=>{const n=el('div',text);n.className='panel';return n}
        const btn=(label,run,primary=false,parent=root)=>{
          const b=el('button',label,parent)
          b.type='button'
          if(primary)b.className='primary'
          b.onclick=typeof run==='string'?()=>show(run):run
          return b
        }
        const field=(title,initial,options)=>{
          const label=el('label',title)
          const c=el(Array.isArray(options)?'select':'input','',label)
          if(Array.isArray(options))options.forEach(x=>c.add(new Option(x,x)))
          else{c.type=options||'text';c.maxLength=70;c.autocomplete='off'}
          c.value=initial
          return c
        }
        const search=(label,items,open)=>{
          const input=field(label,'','search')
          const out=el('div')
          input.oninput=()=>{
            out.replaceChildren()
            for(const text of items.filter(x=>x.includes(input.value.trim())))btn(text,()=>open(text),false,out)
            if(!out.childElementCount)out.textContent='일치하는 항목이 없어요.'
          }
          input.oninput()
        }
        const links=items=>{const dest=row();for(const [name,k] of items)btn(name,k,false,dest)}
        render({root,id,el,info,btn,field,links,search,again:()=>live[id](root)})
      }
    }
  }
  let day=6,post=0,person='math02',owner='math01'
  ui('activity day',({id,root,info,btn,links,again})=>{
    const week=studyStatus.week()
    if(id==='activity'){
      const row=document.createElement('div')
      row.className='flex';root.append(row)
      week.forEach(({label,total},i)=>{
        const pick=btn((i===6?'오늘':label)+' · '+total+'회',()=>{day=i;again()},false,row)
        pick.setAttribute('aria-pressed',String(i===day))
      })
    }
    const {total,right,date}=week[day]
    info(date+' · '+(total?'정답 '+right+'회 · 오답 '+(total-right)+'회':'풀이 기록 없음'))
    if(id==='activity'){
      if(total)btn('선택한 날짜 보기','day')
      links([['모든 풀이 보기','history'],['오답 복습','wrong'],['업적','badges']])
    }else{
      if(total)studyStatus.day(root,date)
      btn('다른 날 보기','activity')
    }
  })
  ui('rating ratingreport',({info,el,links})=>{
    for(const [name,score,delta] of [['다항식',1240,'+30'],['이차함수',1080,'−10']]){
      info(name+' · '+score+'점 ('+delta+')')
      const p=el('progress');p.max=1500;p.value=score;p.setAttribute('aria-label',name+' 점수')
    }
    links([['변화 기록','activity'],['진단하기','level'],['보완 단원 연습','work']])
  })
  ui('badges badge',({id,el,info,btn,field})=>{
    const count=42+studyStatus.newQuestions(),left=Math.max(0,50-count)
    const milestone='해답 항해 · '+count+' / 50문제'
    if(id==='badge'){
      info(milestone+(left?'':' · 달성'))
      el('p','정답을 확인한 서로 다른 문제를 세요. 같은 문제의 다시 풀이는 제외해요.')
      el('small','이전 학습 예시 42문제에 이번 탭의 새 문제를 더해요.')
      if(left)btn('남은 '+left+'문제 연습하기','owned',true)
      btn('업적 목록','badges')
      return
    }
    const filter=field('조건','진행 중',['진행 중','달성'])
    const line=info('')
    filter.onchange=()=>line.textContent=filter.selectedIndex?(left?'해답 항해 · 35문제 단계 달성':milestone+' · 달성'):(left?milestone+' · '+left+'문제 남음':'진행 중인 업적이 없어요.')
    filter.onchange();btn('달성 조건 보기','badge',true);btn('누적 풀이 확인','activity')
  })
  const notices=[['수업 · 이차함수 과제','6월 12일 금요일까지 연습 3문제를 제출하세요.'],['서비스 · 간편풀이 안내','설정에서 모바일 간편풀이를 켜면 한 문제씩 열려요.']]
  ui('notice',({search})=>search('공지 검색',notices.map(x=>x[0]),x=>{post=notices.findIndex(n=>n[0]===x);show('post')}))
  ui('post',({info,btn})=>{info(notices[post].join(' · '));btn(post?'학습 환경 설정':'과제 보기',post?'settings':'assign',true)})
  ui('inbox',({search,links})=>{
    search('최근 대화 검색',friendState.names.map(x=>x+' · '+friendState.latest(x)),x=>{friendState.select(x.split(' · ')[0]);show('chat')})
    links([['친구 메뉴','friendmenu'],['새 대화','friends'],['그룹 대화','gchat']])
  })
  ui('friendmenu friendprofile',({id,info,btn,links,again})=>{
    const name=friendState.current(),connected=friendState.names.includes(name)
    if(id==='friendprofile'){
      info(name+' · '+(connected?'친구':'목록에서 제외됨'))
      info(name==='math01'?'1,240점 · 일차함수 연습 중':'최근 공개한 학습 기록 없음')
      if(connected)btn('쪽지 보내기','chat',true)
      btn('친구 메뉴','friendmenu')
      return
    }
    info(name)
    btn('프로필 보기','friendprofile')
    if(connected){
      btn('쪽지 보내기','chat')
      const remove=btn('친구 삭제',()=>{
        remove.disabled=true
        info(name+'을 친구 목록에서 제외할까요? 대화는 남아 있어요.')
        btn('취소',again)
        btn('목록에서 제외',()=>{friendState.names.splice(friendState.names.indexOf(name),1);again()})
      })
    }else btn('다시 추가',()=>{friendState.names.push(name);again()})
    btn('친구 목록','friends')
  })

  const groups=['수요일 수학 모임'],publicName='이차함수 연구회'
  let group=groups[0],members=['math01','math02','math03','math04'],deputy='',invite='math05'
  const events=[]
  const groupState=new Map()
  const shared={groupflows:[0,2],grouppapers:[1,3]}
  function switchGroup(next,created=false){
    groupState.set(group,{members,owner,deputy,shared:{...shared}})
    group=studyGroup.name=next
    const saved=groupState.get(group)
    members=saved?.members||(created?['math01']:['math01','math02','math03','math04'])
    owner=saved?.owner||'math01';deputy=saved?.deputy||''
    Object.assign(shared,saved?.shared||{groupflows:[],grouppapers:[]})
    tag='전체';period='전체 기간'
  }
  ui('groups',({search,links})=>{
    search('내 그룹 찾기',groups,x=>{switchGroup(x);show('group')})
    links([['그룹 추가','groupadd'],['학원','academy']])
  })
  ui('groupadd',({links})=>links([['공개 그룹','findgroup'],['초대 코드','join'],['직접 만들기','create']]))
  ui('findgroup',({search})=>search('공개 그룹 검색',[publicName],()=>show('joinpublic')))
  ui('join',({field,info,btn})=>{
    const code=field('체험용 코드','MATH06')
    const state=info('MATH06으로 연습하세요.')
    btn('그룹 확인',()=>{if(code.value.trim()==='MATH06')show('joinauth');else state.textContent='체험 코드가 맞지 않아요.'},true)
  })
  ui('joinpublic joinauth create',({id,field,info,btn})=>{
    const create=id==='create',name=id==='joinpublic'?publicName:'수요일 수학 모임'
    const title=create?field('그룹 이름','주말 수학 모임'):null
    const scope=create?field('공개 범위','비공개',['공개','비공개']):null
    const auth=id==='joinauth'?field('체험용 암호 확인','일치',['일치','불일치']):null
    const status=info(create?'같은 이름은 사용할 수 없어요.':name+' · '+members.length+'명')
    btn(create?'만들기':'참가',()=>{
      if(auth&&auth.selectedIndex){status.textContent='그룹 암호를 확인하세요.';return}
      const target=create?title.value.trim():name
      if(create&&(!target||groups.includes(target))){status.textContent='새 그룹 이름을 입력하세요.';return}
      switchGroup(target,create)
      if(!groups.includes(group))groups.push(group)
      if(scope)visibility.set(group,scope.value)
      show('group')
    },true)
  })
  const visibility=new Map()
  ui('group',({info,btn,links})=>{
    info(group+' · '+(visibility.get(group)||'공개')+' · '+members.length+'명')
    events.filter(e=>e.group===group).forEach(e=>info(e.title+' · '+e.at))
    links([['구성원','members'],['일정 추가','groupevent'],['공유 풀이','groupflows'],['공유 시험지','grouppapers'],['그룹 대화','gchat']])
    if(groups.includes(group))btn('나가기',()=>btn('체험 그룹에서 나가기',()=>{groups.splice(groups.indexOf(group),1);show('groups')},true))
  })
  ui('groupevent',({field,btn,info})=>{
    const title=field('모임 주제','이차함수 오답 발표'),at=field('시각','18:00','time')
    const out=info(group)
    btn('그룹에 일정 추가',()=>{
      if(!title.value.trim()||!at.value){out.textContent='주제와 시간을 입력하세요.';return}
      events.push({title:title.value.trim(),at:at.value,group});show('group')
    },true)
  })
  ui('members',({search,info,links,btn})=>{
    info('관리자 '+owner+(deputy?' · 부관리자 '+deputy:''))
    search('구성원 찾기',members,x=>{person=x;show('deputy')})
    btn('친구 초대','invite')
    links([['관리자 양도','transfer'],['구성원 제외','remove']])
  })
  ui('invite',({field,btn,info})=>{
    const pick=field('초대 대상',invite,['math05','math06'])
    const state=info(group)
    btn('초대 보내기',()=>{invite=pick.value;state.textContent=invite+' · 초대 대기 중'},true)
  })
  ui('deputy transfer remove',({id,info,btn,field})=>{
    const available=members.filter(x=>x!==owner)
    if(!available.length){info('대상이 없어요.');return}
    const select=field('대상',available.includes(person)?person:available[0],available)
    const action=btn('확인',()=>{
      person=select.value
      if(id==='transfer')owner=person
      if(id==='remove')members=members.filter(x=>x!==person)
      if(id==='deputy')deputy=person===deputy?'':person
      else if(deputy===person)deputy=''
      show('members')
    },true)
    select.onchange=()=>action.textContent=id==='transfer'?'관리자 양도':id==='remove'?'그룹에서 제외':select.value===deputy?'부관리자 해제':'부관리자 임명'
    select.onchange();btn('취소','members')
  })

  const bank=['이차함수','다항식','수열','집합','명제','미분법']
  let kind='groupflows',tag='전체',period='전체 기간',source=0
  ui('groupflows grouppapers',({id,btn,info,again})=>{
    kind=id
    const paper=id==='grouppapers'
    info(group)
    btn('필터 · '+tag+' · '+period,'groupfilter')
    const shown=shared[id].filter(i=>(tag==='전체'||bank[i]===tag)&&(period==='전체 기간'||i*8<(period==='최근 7일'?7:30)))
    if(!shown.length)info('이 조건의 공유 자료가 없어요.')
    for(const i of shown){
      btn(bank[i]+(paper?' 시험지':' 풀이')+' · '+i*8+'일 전',()=>{source=i;show(paper?'paperinfo':'sharedflow')})
      btn('공유 취소',()=>{
        shared[id]=shared[id].filter(x=>x!==i);again()
        info(bank[i]+' 공유를 취소했어요.')
        btn('다시 공유',()=>{shared[id].push(i);again()})
      })
    }
    btn('내 자료 공유',paper?'sharepapers':'shareflows',true)
  })
  ui('groupfilter',({field,btn})=>{
    const pick=field('단원',tag,['전체',...bank]),when=field('기간',period,['최근 7일','최근 30일','전체 기간'])
    btn('필터 적용',()=>{tag=pick.value;period=when.value;show(kind)},true)
  })
  ui('shareflows sharepapers',({id,root,el,btn,info})=>{
    const paper=id==='sharepapers',list=paper?'grouppapers':'groupflows'
    info(group+' · '+(paper?'제목과 문항만 공유해요.':'풀이를 최대 5개까지 골라 주세요.'))
    const checks=bank.map((x,i)=>{
      const input=el('input','',el('label',x+(paper?' · 6문항 ':' · 풀이 ')))
      input.type='checkbox';input.disabled=shared[list].includes(i)
      if(input.disabled)input.parentElement.append(' 이미 공유됨')
      return input
    })
    const status=info('')
    status.setAttribute('role','status')
    const share=btn('선택 항목 공유',()=>{
      const selected=checks.flatMap((x,i)=>x.checked?[i]:[])
      if(!selected.length||(!paper&&selected.length>5)){status.textContent='선택 수량을 확인하세요.';return}
      shared[list].push(...selected);tag='전체';period='전체 기간';show(list)
    },true)
    const update=()=>{
      const count=checks.filter(x=>x.checked).length
      status.textContent=group+' · '+count+'개 선택'+(!paper&&count>5?' · 5개 이하로 줄여 주세요.':'')
      share.disabled=!count||(!paper&&count>5)
    }
    checks.forEach(x=>x.onchange=update)
    update();btn('목록으로',list)
  })
  ui('paperinfo sharedflow',({id,info,btn})=>{
    const paper=id==='paperinfo'
    info(bank[source]+' · math02 · '+(paper?'시험지 '+(source+1)+'번 · 6문항':'풀이 과정 공개'))
    btn(paper?'목록으로':'원본 열기',paper?'grouppapers':'work',true)
  })

  let answers=[],team=[],snapshot=0
  const problems=[['2x = 6일 때 x는?',3],['3²의 값은?',9],['√49의 값은?',7],['x + 5 = 11일 때 x는?',6],['원점의 x좌표는?',0],['y = (x − 2)² + 1의 최솟값은?',1],['3과 5의 평균은?',4],['2의 세제곱은?',8],['5!의 값은?',120],['y = 2x + 3의 기울기는?',2]]
  const score=()=>answers.filter((x,i)=>problems[i][1]===x).length
  const unfinished=()=>answers.length>0&&answers.length<problems.length
  ui('arena',({info,btn,links})=>{
    info('1대1 연습 대결 · 10문항')
    if(unfinished())btn(answers.length+'문항 제출 · 이어하기','resumematch',true)
    if(answers.length===10)btn('직전 경기 · '+score()+' / 10 정답','result')
    btn('새 대결 시작','room',!unfinished())
    links([['순위 보기','rank'],['연습 상대','botready']])
  })
  ui('room',({info,field,btn})=>{
    const code=field('참가 코드','MATH10')
    const status=info('체험 코드 MATH10으로 입장하세요.')
    status.setAttribute('role','status')
    const join=btn('입장',()=>{
      if(code.value.trim().toUpperCase()!=='MATH10'){
        status.textContent='참가 코드를 확인하세요. 체험용 코드는 MATH10이에요.'
        code.focus();code.select();return
      }
      show('matchconfirm')
    },true)
    code.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)join.click()}
    btn('대결장으로','arena')
  })
  ui('matchconfirm',({info,btn})=>{
    info('MATH10 · 객관식 5문항과 숫자 단답형 5문항')
    info('체험은 시간 제한이 없어요. 정답 수로 승패를 정해요.')
    if(unfinished())info('현재 '+answers.length+'개 답안은 새 경기에 입장할 때 초기화돼요.')
    btn('매칭 시작','matching',true)
    btn('취소','arena')
  })
  ui('matching',({info,links})=>{
    info('체험 상대를 선택하세요.')
    links([['연습 봇','botready'],['체험 학생','ready'],['매칭 취소','arena']])
  })
  ui('ready botready resumematch',({id,info,btn})=>{
    if(id==='resumematch'){
      if(unfinished()){
        info(answers.length+' / 10문제 제출 · 다음은 '+(answers.length+1)+'번 문제예요.')
        btn('경기 계속하기','match',true)
      }else info('이어 할 경기가 없어요.')
    }else{
      info((id==='botready'?'연습 봇':'체험 학생')+' · 10문항')
      if(unfinished())btn('기존 경기 계속하기','match',true)
      btn(unfinished()?'기존 답안 지우고 새 경기 시작':'준비 완료',()=>{answers=[];team=[];show('match')},!unfinished())
    }
    btn('대결장으로','arena')
  })
  ui('match',({info,btn,field,again,links})=>{
    const at=answers.length
    if(at===10){btn('대결 결과','result');return}
    const [q,correct]=problems[at]
    const status=info((at+1)+' / 10 · '+q)
    const submit=x=>{
      answers.push(x)
      if(answers.length===10){team=[];show('result')}else again()
    }
    if(at<5)links(Array.from({length:5},(_,i)=>{const n=Math.max(0,correct-((at+2)%5))+i;return [String(n),()=>submit(n)]}))
    else{
      const answer=field('숫자 답안','','number')
      btn('제출',()=>{if(answer.value===''){status.textContent='숫자를 입력하세요. '+q;return}submit(Number(answer.value))},true)
    }
    btn('중단하고 대결장으로','arena')
  })
  ui('result rank',({id,info,btn,el})=>{
    const n=answers.length===10?score():7
    info(id==='rank'?'1위 math10 · 1,370점 / 8위 나 · 1,240점':(answers.length===10?'':'예시 · ')+n+' : 6 · '+(n>6?'승리':n===6?'무승부':'패배'))
    if(id==='result')for(const [i,answer] of answers.entries())el('p',(i+1)+'번 · 내 답 '+answer+' · 정답 '+problems[i][1])
    btn('다시 대결','ready',true)
  })
  ui('teamchat',({info,field,btn,again})=>{
    team.forEach(m=>info(m))
    const msg=field('팀원에게 보낼 예시 문장','6번은 꼭짓점을 확인해 봐.')
    btn('전송',()=>{if(msg.value.trim()){team.push(msg.value.trim());again()}},true)
    btn('경기로','match')
  })
  ui('academy attendance consult payment',({id,info,links})=>{
    if(id!=='academy'){
      info(({attendance:'출석부는',consult:'상담 기록은',payment:'수납 내역은'})[id]+' 담당 교사와 학원 운영자가 관리합니다.')
      info(({attendance:'출석 정정은 수업일을 적어 담당 교사에게 요청하세요.',consult:'상담 내용은 개인정보 보호를 위해 담당 교사에게 직접 문의하세요.',payment:'납부 확인과 영수증은 보호자와 함께 학원에 요청하세요.'})[id])
      links([['학원으로','academy'],['내 학습 기록','history']]);return
    }
    info('고1 수학반 · 최근 제출 1건')
    links([['출석','attendance'],['상담','consult'],['납부 기록','payment'],['권한별 요약 예시','snapshot']])
  })
  ui('snapshot buildsnapshot',({id,info,field,btn})=>{
    info('담당자용 예시 · 실제 학원과 연결되지 않습니다.')
    if(id==='snapshot'){
      if(snapshot)info(snapshot+' · 8 / 10문제 정답 · 출석 9 / 10회')
      btn('요약 만들기','buildsnapshot',true)
    }else{
      const student=field('체험 학생','학생 1',['학생 1','학생 2'])
      const group=field('체험 학급','수학 A',['수학 A','수학 B'])
      btn('요약 생성',()=>{snapshot=group.value+' · '+student.value;show('snapshot')},true)
    }
  })

  const profile={'표시 이름':'학생 1','학교':'예시고','학년':'고1','계열':'자연계열','학습 과목':'공통수학'}
  ui('profile editprofile',({id,field,info,btn,links})=>{
    if(id==='profile'){
      info(Object.values(profile).filter(Boolean).join(' · '))
      links([['편집','editprofile'],['설정','settings'],['로그아웃','logout']])
    }else{
      const inputs=Object.keys(profile).map(k=>[k,field(k,profile[k])])
      const status=info('표시 이름과 학년을 입력하세요. 체험용 정보만 사용하세요.')
      btn('변경사항 저장',()=>{
        if(!inputs[0][1].value.trim()||!inputs[2][1].value.trim()){status.textContent='이름과 학년은 비워 둘 수 없어요.';return}
        for(const [label,input] of inputs)profile[label]=input.value.trim()
        show('profile')
      },true)
    }
  })
  ui('passwd deleteaccount',({id,info,btn})=>{
    if(id==='passwd'){
      info('체험 화면에서는 비밀번호를 변경할 수 없어요. 실제 비밀번호는 입력하지 마세요.')
      info('비밀번호를 잊었다면 계정을 발급한 담당자에게 재설정을 요청하세요.')
    }else{
      info('체험 화면에서는 계정을 삭제하지 않아요. 새로고침하면 체험 기록이 초기화돼요.')
      info('실제 탈퇴는 계정 담당자에게 요청하세요. 먼저 학습 기록과 제출 답안의 보관 여부를 확인하세요.')
    }
    btn('프로필로','profile')
  })
  ui('logout',({links})=>links([['로그인 시안으로','login'],['취소','profile']]))
  ui('license',({search,el})=>{
    const out=el('output')
    search('패키지 찾기',['Flutter','Dart','Material Icons'],x=>{out.textContent=x+(x==='Material Icons'?' · Apache 2.0':' · BSD 3-Clause')})
  })
  ui('filter',({field,info,btn})=>{
    const type=field('자료 유형','전체',['전체','문제세트','시험지','코스'])
    const level=field('과정','전체',['전체','중3','고1'])
    const price=field('가격','전체',['전체','무료','유료'])
    const out=info('조건을 선택한 뒤 필터를 적용하세요.')
    btn('필터 적용',()=>{
      const rows=[['문제세트','고1','무료','이차함수 연습'],['시험지','중3','무료','그래프 실전'],['코스','고1','무료','함수의 대칭성']]
      out.textContent=rows.filter(r=>[type,level,price].every((f,i)=>f.value==='전체'||r[i]===f.value)).map(r=>r[3]).join(' · ')||'일치하는 자료가 없어요.'
    },true)
    btn('마켓으로','market')
  })
  ui('sample graphs',({id,field,info,btn})=>{
    const graph=id==='graphs'
    const entries=graph?['일차함수 y = 2x + 1','이차함수 y = x²']:['1단원 꼭짓점과 대칭축','2단원 최댓값과 최솟값']
    const pick=field(graph?'함수':'목차',entries[0],entries)
    const out=info('')
    pick.onchange=()=>out.textContent=graph?(pick.selectedIndex?'꼭짓점 (0, 0)':'기울기 2 · y절편 1'):(pick.selectedIndex?'정의역을 먼저 확인하세요.':'제곱항이 0이 되는 점을 찾아보세요.')
    pick.onchange()
    btn(graph?'그래프 도구':'자료 상세',graph?'graph':'listing')
  })
  ui('tools',({links})=>links([['빠른 노트','quick'],['집중 타이머','timer'],['집중 모드','focus']]))
  ui('endtimer',({links})=>links([['다시 설정','timer'],['학습 도구','tools']]))
  ui('emptywork',({info,btn})=>{const status=info('남은 과제 0개');btn('새로고침',()=>{status.textContent='확인 완료 · 새로 배정된 과제가 없어요.'})})
  ui('noshare',({info,links})=>{
    info('공유 범위는 최근 60일 풀이입니다. 시험지는 제목과 문항만 공유돼요.')
    links([['문제 풀기','work'],['시험지 만들기','build'],['그룹으로','group']])
  })
  ui('sharederror resultretry',({id,info,btn})=>{
    const group=id==='sharederror'
    const output=info(group?'친구의 풀이를 열 수 없어요.':'대결 결과를 불러오지 못했어요.')
    const run=btn('다시 시도',()=>{run.disabled=true;output.textContent='다시 불러왔어요.';btn(group?'풀이 열기':'결과 확인',group?'sharedflow':'result',true)})
  })

})()
