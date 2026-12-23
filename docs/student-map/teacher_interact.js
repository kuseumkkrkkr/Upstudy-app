;(()=>{
  const button=(a,l,p=false)=>'<button type="button" data-teach="'+a+'" class="'+(p?'primary':'')+'">'+esc(l)+'</button> '
  const field=(k,l,v='')=>'<label>'+esc(l)+'<input maxlength="100" name="'+k+'" value="'+esc(String(v))+'"></label>'
  const panel=x=>'<div class="panel">'+esc(String(x))+'</div>'
  const menu=(k,l,items,active)=>'<label>'+l+'<select name="'+k+'">'+items.map(x=>'<option'+(active===x?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
  const register=(ids,render)=>{
    for(const key of ids.split(' ')) live[key]=root=>{
      const val=k=>root.querySelector('[name="'+k+'"]').value.trim()
      const draw=()=>{
        const [body,action]=render(val,key,root)
        root.innerHTML=body+'<p role="status"></p>'
        root.onclick=e=>{
          const b=e.target.closest('[data-teach]')
          if(!b)return
          const id=b.dataset.teach
          if(id.startsWith('t_'))return show(id)
          action?.(id,draw,text=>{root.querySelector('[role=status]').textContent=text})
        }
      }
      draw()
    }
  }
  let paperTitle='이차함수의 그래프'
  const bank=[
   {q:'y = (x − 2)² + 1의 꼭짓점은?',opts:['(−2, 1)','(2, 1)','(2, −1)','(1, 2)','(0, 1)'],answer:1},
   {q:'y = (x − 2)² + 1의 y절편은?',opts:['1','2','3','4','5'],answer:4}
  ]
  let paper=bank.slice(),saved=null,restorePaper=null,restoreModules=null
  register('t_manual t_manual_error',(_,key,r)=>[
    field('stem','문제','y = (x − 2)² + 1의 최솟값은?')+
    '<small>정답 하나를 선택하고 보기를 수정해 보세요.</small>'+
    [0,1,2,3,4].map(i=>'<label><input type="radio" name="correct" value="'+i+'" '+(i===1?'checked':'')+'> '+(i+1)+'번을 정답으로</label><input aria-label="보기 '+(i+1)+'" name="o'+i+'" maxlength="50" value="'+(key==='t_manual_error'&&i===3?1:i)+'">').join('')+
    button('add','저장하고 담기',true)+button('t_exam','취소'),
    (a,draw,msg)=>{
      const q=_('stem'),opts=[0,1,2,3,4].map(i=>_('o'+i)),answer=Number(r.querySelector('[name=correct]:checked').value)
      if(!q||opts.includes('')||new Set(opts).size!==5)return msg('문제와 서로 다른 보기 5개를 입력하세요.')
      if(paper.some(x=>x.q===q))return msg('이미 담은 문제예요.')
      if(paper.length>=100)return msg('최대 100문항까지 담을 수 있어요.')
      const item={q,opts,answer}
      paper.push(item);bank.push(item);show('t_set')
    }
  ])
  let selected=0,sizes=new Map(),query=''
  const remember=()=>{saved={title:paperTitle.trim(),items:paper.slice(),sizes:new Map(sizes),at:new Date().toLocaleString('ko-KR')}}
  const itemText=(q,i)=>'<div class="panel" style="font-size:'+(sizes.get(q)||16)+'px">'+(i+1)+'. '+esc(q.q)+'</div>'
  register('t_exam t_set t_paper t_item',(val,k,r)=>{
    const title=field('paper','시험지 제목',paperTitle)
    const undo=restorePaper?button('undo','문항 빼기 취소'):''
    const actions=button('save','문서함 저장',true)+button('t_assign','과제 배정')
    const add=button('t_manual','문항 작성')+button('t_search','문제 검색')
    const list=paper.map((x,i)=>itemText(x,i)+(k==='t_paper'?'<p>'+esc(x.opts.join('　·　'))+'</p>':'')+
      button('edit'+i,(i+1)+'번 편집')+(k==='t_paper'?'':(i?button('up'+i,'위로'):'')+button('del'+i,'빼기'))).join('')||'<p>문항을 작성하거나 검색해 담아 주세요.</p>'
    const ix=Math.min(selected,paper.length-1),q=paper[ix]
    r.oninput=e=>{if(e.target.name==='paper')paperTitle=e.target.value}
    let content
    if(k==='t_item'){
      content=undo+(q?itemText(q,ix)+panel('정답 '+(q.answer+1)+'번 · '+q.opts[q.answer])+
        button('smaller','글자 줄이기')+button('larger','글자 키우기')+panel('글자 크기 '+(sizes.get(q)||16)+'px')+
        (ix?button('up'+ix,'앞 문항과 교환'):'')+(ix+1<paper.length?button('down'+ix,'다음 문항과 교환'):'')+
        button('del'+ix,'문항 빼기'):add)+button('t_paper','미리보기')
    }else if(k==='t_paper'){
      content='<h3>'+esc(paperTitle||'제목 없음')+'</h3>'+button('t_layout','레이아웃')+button('t_stats','문항 통계')+list+button('t_set','순서 변경')+actions
    }else if(k==='t_set'){
      content=panel((paperTitle||'제목 없음')+' · '+paper.length+'문항')+undo+list+add+button('t_paper','미리보기')+button('t_exam','제작 화면')+actions
    }else{
      content=title+add+button('t_papers','시험지 열기')+button('t_set','담은 문제 '+paper.length+'개')+undo+list+button('t_paper','미리보기')+actions+button('t_results','제출 현황')
    }
    return [content,(a,draw,msg)=>{
      const i=Number(a.replace(/\D/g,''))
      if(a==='save'){
        if(!paperTitle.trim()||!paper.length)return msg('시험지 제목을 입력하고 문항을 하나 이상 담으세요.')
        remember();show('t_saved');return
      }
      if(a.startsWith('edit')){selected=i;show('t_item');return}
      if(a==='undo'){const [index,item]=restorePaper;if(!paper.includes(item))paper.splice(index,0,item);restorePaper=null}
      else if(a==='larger'||a==='smaller'){
        const size=(sizes.get(q)||16)+(a==='larger'?2:-2)
        if(size<14||size>28)return msg('글자 크기는 14~28px까지 조절할 수 있어요.')
        sizes.set(q,size)
      }else if(a.startsWith('del')){restorePaper=[i,paper.splice(i,1)[0]]}
      else{
        const dest=i+(a.startsWith('down')?1:-1)
        ;[paper[dest],paper[i]]=[paper[i],paper[dest]]
        selected=dest
      }
      draw()
    }]
  })
  const savedLabel=()=>panel(saved.title+' · '+saved.items.length+'문항 · '+saved.at)
  register('t_saved',()=>[saved?savedLabel()+panel('이 탭의 문서함에 저장했어요.')+button('t_papers','저장본 확인')+button('t_assign','과제 배정'):
    panel('현재 초안 · '+paperTitle+' · '+paper.length+'문항')+button('store','초안 저장',true), (a,draw,msg)=>{
      if(!paperTitle.trim()||!paper.length)return msg('제작 화면에서 제목과 문항을 확인하세요.')
      remember();draw()
    }])
  register('t_papers',()=>[(saved?savedLabel()+button('t_reopen','저장본 선택',true):panel('이 탭에 저장한 시험지가 없습니다.')+button('t_saved','현재 초안 저장'))+button('t_exam','편집으로')])
  register('t_reopen',()=>[saved?savedLabel()+panel('현재 편집 중인 내용은 저장본으로 교체돼요.')+button('t_papers','취소')+button('open','열기',true):
    panel('다시 열려면 시험지를 먼저 저장하세요.')+button('t_exam','제작 화면으로'),()=>{
      paperTitle=saved.title;paper=saved.items.slice();sizes=new Map(saved.sizes);restorePaper=null;show('t_paper')
    }])
  register('t_search t_searchtext t_hits',(val,k,r)=>{
    const matches=()=>bank.map((x,i)=>x.q.includes(query)?panel(x.q)+(paper.includes(x)?'담은 문항':button('pick'+i,'담기')):'').join('')||panel('다른 단어나 수식을 검색해 보세요.')
    const search=field('q','문제 내용 검색',query)+button('find','검색',true)
    const body=k==='t_search'?search+button('t_searchtext','텍스트 검색')+button('t_searchtag','태그 검색')+button('t_searchdate','날짜 검색'):
      k==='t_searchtext'?search+button('clear','검색어 지우기')+button('t_search','검색 방식 변경'):
      panel((query||'전체')+' · '+bank.filter(x=>x.q.includes(query)).length+'개 결과')+button('t_searchtext','검색어 변경')+matches()
    return [body+button('t_set','담은 문제 확인'),(a,draw,msg)=>{
      if(a==='clear'){query='';draw();return}
      if(a==='find'){query=val('q');show('t_hits');return}
      if(paper.length>=100)return msg('100문항을 넘지 않도록 먼저 담은 문항을 빼세요.')
      paper.push(bank[Number(a.slice(4))]);draw();msg('시험지에 담았어요.')
    }]
  })
  register('t_assign t_assignerror',(val,key,r)=>{
    const count=assignmentRows().length
    const check=()=>!paperTitle.trim()||!paper.length||paper.length>30||new Set(paper.map(q=>q.q)).size!==paper.length
    const warning=key==='t_assignerror'||check()?panel('배정 전 확인 · 시험지 제목과 서로 다른 문항 1~30개가 필요해요.'):''
    return [warning+panel(paperTitle+' · '+paper.length+'문항')+menu('student','체험 학생',['student01','student02'])+
      button('send',count?'새 회차 검토':'이 학생에게 배정',true)+button('t_set','문항 검토')+'<div data-approval></div>',(a,draw,msg)=>{
      if(check())return msg('문항 검토에서 제목과 중복 문항, 문항 수를 확인하세요.')
      const student=val('student')
      if(a==='cancel')return draw()
      if(a==='send'&&count){
        const rows=assignmentRows().filter(x=>x.sent.student===student)
        r.querySelector('[data-approval]').innerHTML=panel(student+' · '+(count+1)+'회차 배정 · '+paperTitle+' · '+paper.length+'문항')+
          panel('이 학생의 기존 과제 '+rows.length+'건과 저장한 답안 '+rows.reduce((sum,x)=>sum+Object.keys(x.answers).length,0)+'개를 보존해요.')+
          button('confirm','새 회차 배정',true)+button('cancel','취소')
        r.querySelector('select').disabled=true
        r.querySelector('[data-teach=send]').disabled=true
        r.querySelector('[data-teach=cancel]').focus()
        return
      }
      assignRound({title:paperTitle.trim(),student,ids:paper.map((_,i)=>i),items:structuredClone(paper)})
      remember()
      show('t_assigned')
    }]
  })
  register('t_results t_assigned',(_,k)=>{
    const rows=assignmentRows()
    const summary=row=>panel(row.sent.round+'회차 · '+row.sent.student+' · '+row.sent.title+' · '+row.sent.ids.length+'문항 · '+assignmentStatus(row))
    if(!rows.length){
      return [k==='t_assigned'?panel('배정 예시 · student01 · '+paperTitle+' · '+paper.length+'문항')+button('t_assign','배정 체험하기',true):
        panel('아직 배정한 시험지가 없습니다.')+button('t_exam','시험지 편집',true)]
    }
    return [summary(trial)+'<button class="primary" data-demo="inbox">배정받은 학생으로 풀기</button>'+
      (k==='t_assigned'?button('t_results','제출 현황'):'')+button('t_exam','시험지 편집')+
      (rows.length>1?'<h3>다른 회차</h3>'+rows.filter(x=>x.sent!==trial.sent).map(x=>summary(x)+button('round'+x.sent.round,x.sent.round+'회차 열기')).join(''):''),
      a=>{switchAssignment(Number(a.slice(5)));show('t_results')}]
  })
  const groups=[{name:'함수 탐구반',capacity:12,locked:false,count:3,notice:['금요일 단원평가 안내','3~7쪽을 미리 읽으세요.']}]
  let current=groups[0],draft={name:'공통수학 심화반',capacity:'12',locked:false}
  const groupCode=()=> 'STUDY'+(groups.indexOf(current)+7)
  const groupLabel=g=>g.name+' · '+g.count+' / '+g.capacity+'명'+(g.locked?' · 잠금':'')
  register('t_groups',()=>[button('t_groupnew','그룹 생성',true)+groups.map((g,i)=>button('choose'+i,groupLabel(g))).join(''),a=>{
    current=groups[Number(a.slice(6))];show('t_group')
  }])
  register('t_groupnew t_lock',(val,k,r)=>{
    const lock=k==='t_lock'
    r.oninput=e=>{
      const t=e.target
      if(t.name==='lock')draft.locked=t.checked
      if(t.name==='group')draft.name=t.value
      if(t.name==='capacity')draft.capacity=t.value
    }
    const form=lock?panel(draft.name+' · 최대 '+draft.capacity+'명')+'<label><input type="checkbox" name="lock" '+(draft.locked?'checked':'')+'> 비밀번호 잠금 · 예시만 사용</label>'+button('t_groupnew','이름 및 인원 수정'):
      field('group','그룹명',draft.name)+field('capacity','최대 인원',draft.capacity)+button('t_lock','입장 방식 · '+(draft.locked?'잠금':'참여코드'))
    return [form+button('create','이 설정으로 그룹 만들기',true)+button('t_groups','그룹 목록'),(a,draw,msg)=>{
      const name=draft.name.trim(),capacity=Number(draft.capacity)
      if(!name||!Number.isSafeInteger(capacity)||capacity<1)return msg('그룹명과 1 이상의 정수 인원을 입력하세요.')
      if(groups.some(g=>g.name===name))return msg('다른 그룹명을 입력하세요.')
      current={name,capacity,locked:draft.locked,count:0,notice:null}
      groups.push(current);draft={name:'',capacity:'12',locked:false};show('t_share')
    }]
  })
  register('t_share t_qr',(_,k,r)=>[
    panel(current.name)+(k==='t_qr'?'<h3>'+groupCode()+'</h3><p>이 코드를 학생에게 보여 주세요. 체험에서는 QR과 초대 링크를 발급하지 않아요.</p>':
     panel('체험용 참여코드 · '+groupCode())+button('t_qr','학생에게 크게 보여 주기'))+
     button('copy','코드 복사')+button('t_group','그룹 열기')+button('t_groups','그룹 목록'),async(a,draw,msg)=>{
      const code=groupCode()
      try{await navigator.clipboard.writeText(code);msg('참여코드를 복사했어요.')}
      catch{msg('복사 권한이 없어요. '+code+'를 직접 입력하세요.')}
    }])
  register('t_group',()=>[panel(groupLabel(current))+button('t_share','학생 초대')+
    (current.count?button('t_members','멤버')+button('t_rooms','채팅'):panel('아직 참여한 학생이 없어요.'))+
    button('t_lesson','수업',true)+button('t_groups','그룹 목록')])
  register('t_lesson',()=>[panel(current.name+' · 공지 '+(current.notice?1:0)+'건')+
    button('t_notices','공지사항')+button('t_notice_new','공지 작성')+
    (current.count?button('t_timetable','수업 일정')+button('t_to_course','코스 배정')+button('t_to_book','숙제 전달')+button('t_analysis','학습 분석'):button('t_share','학생 초대'))+
    button('t_group','그룹으로')])
  register('t_notice_new t_notice_edit',(val,k)=>[field('name','공지 제목',k==='t_notice_new'?'준비물 안내':current.notice?.[0]||'')+field('body','학생에게 보일 내용',k==='t_notice_new'?'그래프 노트를 가져오세요.':current.notice?.[1]||'')+button('post',k==='t_notice_new'?'공지 게시하기':'수정 내용 저장',true),(a,d,msg)=>{
    if(!val('name')||!val('body'))return msg('제목과 내용을 모두 입력하세요.')
    current.notice=[val('name'),val('body')];show('t_notice')
  }])
  register('t_notice',()=>[panel(current.name)+(current.notice?'<article><h3>'+esc(current.notice[0])+'</h3><p>'+esc(current.notice[1])+'</p></article>':panel('등록된 공지가 없습니다.'))+button('t_notices','교사 관리로 돌아가기')])
  register('t_notice_del',()=>[current.notice?panel(current.name+' · '+current.notice[0]+' 공지를 삭제할까요?')+button('remove','공지 삭제하기')+button('t_notices','취소'):button('t_notices','공지 목록'),()=>{current.notice=null;show('t_notices')}])
  register('t_notices',(_,k)=>[panel(current.name)+(current.notice?panel(current.notice.join(' · '))+button('t_notice_edit','수정')+button('t_notice','학생 화면 보기')+button('t_notice_del','삭제'):'등록된 공지가 없습니다.')+button('t_notice_new','공지 작성')])
  let course='이차함수 완성',modules=['교재 보기','문제 풀이'],published=false,stored=''
  const savedCourses=[{course,modules:modules.slice(),published},
    {course:'미분 기초',modules:['교재 보기','문제 풀이'],published:true},
    {course:'수열의 합',modules:['교재 보기'],published:true}]
  let courseMeta={}
  let courseId=0
  const loadCourse=i=>{
    courseId=i
    const item=savedCourses[i]
    courseMeta=item?.meta||{}
    course=item?.course||'';modules=item?.modules.slice()||[];published=item?.published||false
    restoreModules=null
  }
  studyStatus.courseName=()=>course
  studyStatus.courses={
    names:()=>savedCourses.map(x=>x.course),
    shared:()=>savedCourses.filter(x=>x.published).map(x=>x.course),
    current:()=>savedCourses[courseId]?.course,
    meta:()=>courseMeta,
    rename:name=>{
      if(savedCourses.some((x,i)=>x.course===name&&i!==courseId))return false
      course=name
      if(savedCourses[courseId])Object.assign(savedCourses[courseId],{course,meta:courseMeta})
      stored=''
      return true
    },
    remove:targets=>{
      const active=savedCourses[courseId]
      for(let i=savedCourses.length-1;i>=0;i--)if(targets.includes(savedCourses[i].course))savedCourses.splice(i,1)
      if(active&&savedCourses.includes(active))courseId=savedCourses.indexOf(active)
      else if(active)loadCourse(savedCourses.length?0:-1)
      stored=targets.length+'개 코스를 삭제했어요.'
    }
  }
  register('t_module',()=>[panel((course||'새 코스')+' · 이수 조건을 설정할 자료를 고르세요.')+
    button('t_read','교재 보기')+button('t_solve','문제 풀이')+button('t_test','시험지 풀이')+button('t_level','레벨 테스트')+button('t_modules','순서 편집')])
  register('t_course_new t_course_edit t_modules',(val,k,r)=>{
    const fresh=k==='t_course_new'&&courseId!==-1
    const read=()=>{
      if(fresh&&courseId!==-1)loadCourse(-1)
      course=val('course');published=r.querySelector('[name=pub]').checked
    }
    r.oninput=read
    return [(k==='t_modules'?panel('학습 순서 · '+modules.length+'개 모듈'):'')+field('course','코스 제목',fresh?'':course)+'<label><input type="checkbox" name="pub" '+(!fresh&&published?'checked':'')+'> 학생에게 공개</label>'+
    (restoreModules&&!fresh?button('undo','모듈 삭제 취소'):'')+(fresh?[]:modules).map((m,i)=>panel((i+1)+' · '+m)+(i?button('up'+i,'위로'):'')+button('del'+i,'삭제')).join('')+
    menu('type','모듈 유형',['교재 보기','문제 풀이','시험지 풀이','레벨 테스트'])+button('add','모듈 추가')+button('store','저장',true)+button('conditions','이수 조건')+button('cancel','취소'),(a,draw,msg)=>{
      read()
      if(a==='conditions')return show('t_module')
      if(a==='cancel'){loadCourse(savedCourses.length?Math.max(0,courseId):-1);return show('t_courses')}
      if(a==='store'){
        if(!course||!modules.length)return msg('제목과 모듈을 하나 이상 입력하세요.')
        if(savedCourses.some((c,i)=>i!==courseId&&c.course===course))return msg('다른 코스 제목을 사용하세요.')
        if(courseId<0)courseId=savedCourses.length
        savedCourses[courseId]={course,published,modules:modules.slice(),meta:courseMeta}
        stored='저장 완료 · '+course;show('t_courses');return
      }
      const i=Number(a.replace(/\D/g,''))
      if(a==='undo'){modules.splice(...restoreModules);restoreModules=null}
      else if(a==='add')modules.push(val('type'))
      else if(a.startsWith('del')){restoreModules=[i,0,modules.splice(i,1)[0]]}
      else if(i>0)[modules[i-1],modules[i]]=[modules[i],modules[i-1]]
      draw()
    }]
  })
  register('t_courses',()=>[(stored?panel(stored):'')+button('new','새 코스',true)+savedCourses.map((c,i)=>panel(c.course+' · '+(c.published?'공개':'비공개')+' · '+c.modules.join(' → '))+button('edit'+i,'수정')).join('')+button('t_view','코스 목록 관리')+button('t_to_course','공개 코스 배정'),a=>{
    loadCourse(a==='new'?-1:Number(a.slice(4)))
    show(a==='new'?'t_course_new':'t_course_edit')
  }])
})()
