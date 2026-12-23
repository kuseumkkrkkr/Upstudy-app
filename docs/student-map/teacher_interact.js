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
  let paper=bank.slice(),saved=null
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
  register('t_exam t_set t_paper t_item', (val,k,r)=>{
    const title=field('paper','시험지 제목',paperTitle)
    r.oninput=e=>{if(e.target.name==='paper')paperTitle=e.target.value}
    return [title+paper.map((x,i)=>panel((i+1)+'. '+x.q)+(k==='t_paper'?'<p>'+esc(x.opts.join('　·　'))+'</p>':'')+
       (i?button('up'+i,'위로'):'')+button('del'+i,'빼기')).join('')+
       button('t_manual','문항 작성')+button('t_search','문제 검색')+button('t_papers','시험지 열기')+button('t_paper','미리보기')+
       button('save','문서함 저장',true)+button('t_assign','과제 배정')+button('t_results','제출 현황'),
       (a,draw,msg)=>{
         const i=Number(a.replace(/\D/g,''))
         if(a==='save'){
           if(!paperTitle.trim()||!paper.length)return msg('제목과 문항을 확인하세요.')
           saved={title:paperTitle,items:paper.slice()};show('t_saved');return
         }
         if(a.startsWith('del'))paper.splice(i,1)
         else if(i>0)[paper[i-1],paper[i]]=[paper[i],paper[i-1]]
         draw()
       }]
  })
  register('t_saved t_papers t_reopen',(_,k)=>[
    (saved?panel(saved.title+' · '+saved.items.length+'문항')+button(k==='t_reopen'?'open':'t_reopen',k==='t_reopen'?'열기':'저장본 선택',true):panel('아직 저장한 시험지가 없습니다.'))+button('t_exam','편집으로'),
    ()=>{paperTitle=saved.title;paper=saved.items.slice();show('t_paper')}
  ])
  register('t_search t_searchtext t_hits',(val,k,r)=>{
    let query=''
    const view=()=>{r.querySelector('[data-bank]').innerHTML=bank.map((x,i)=>x.q.includes(query)?panel(x.q)+(paper.includes(x)?'담은 문항':button('pick'+i,'담기')):'').join('')||'검색 결과가 없습니다.'}
    r.oninput=()=>{query=val('q');view()}
    return [field('q','문제 내용 검색')+button('find','검색')+'<div data-bank>'+bank.map((x,i)=>panel(x.q)+(paper.includes(x)?'담은 문항':button('pick'+i,'담기'))).join('')+'</div>'+button('t_set','시험지 보기'),a=>{
      if(a!=='find'&&paper.length<100)paper.push(bank[Number(a.slice(4))])
      view()
    }]
  })
  register('t_assign t_assignerror',val=>[panel(paperTitle+' · '+paper.length+'문항')+menu('student','체험 학생',['student01','student02'])+button('send','이 학생에게 배정',true)+button('t_set','문항 검토'),(a,draw,msg)=>{
    if(!paperTitle.trim()||!paper.length||paper.length>30)return msg('시험지 제목과 서로 다른 문항 1~30개가 필요해요.')
    trial.sent={title:paperTitle,student:val('student'),ids:paper.map((_,i)=>i),items:structuredClone(paper)}
    trial.answers={};trial.index=0;trial.done=false
    saved={title:paperTitle,items:paper.slice()}
    show('t_assigned')
  }])
  register('t_results t_assigned',()=>{
    const a=trial.sent
    const status=trial.done?'제출 완료 · '+score()+' / '+a?.ids.length+' 정답':Object.keys(trial.answers).length?'풀이 중':'미시작'
    return [panel(a?(a.student||'student01')+' · '+a.title+' · '+a.ids.length+'문항 · '+status:'이번 체험에서 배정한 시험지가 없습니다.')+
      (a?'<button class="primary" data-demo="inbox">배정받은 학생으로 풀기</button>':'')+button('t_exam','시험지 편집')]
  })
  const names=['함수 탐구반']
  let group=names[0],locked=false
  register('t_groupnew t_lock',(val,k,r)=>[field('group','그룹명','공통수학 심화반')+field('capacity','최대 인원',12)+'<label><input type="checkbox" name="lock" '+(k==='t_lock'?'checked':'')+'> 비밀번호 잠금 · 예시만 사용</label>'+button('create','이 설정으로 그룹 만들기',true),(a,draw,msg)=>{
    if(!val('group')||!Number.isInteger(+val('capacity'))||+val('capacity')<1)return msg('그룹명과 최대 인원을 확인하세요.')
    if(names.includes(val('group')))return msg('다른 그룹명을 입력하세요.')
    group=val('group');names.push(group);locked=r.querySelector('[name=lock]').checked;show('t_share')
  }])
  register('t_groups t_share t_qr t_group',(_,k)=>[panel(group+' · 체험용 참여코드 STUDY'+(names.indexOf(group)+7)+(locked?' · 잠금':''))+
    button('invite','학생 초대',true)+button('t_groupnew','그룹 생성')+button('t_notice_new','공지 작성')+button('t_lesson','수업'),(a,d,msg)=>msg('초대 화면을 확인했어요. 실제 초대는 발송되지 않아요.')])
  let notice=['금요일 단원평가 안내','3~7쪽을 미리 읽으세요.']
  register('t_notice_new t_notice_edit',(val,k)=>[field('name','공지 제목',k==='t_notice_new'?'준비물 안내':notice?.[0])+field('body','학생에게 보일 내용',k==='t_notice_new'?'그래프 노트를 가져오세요.':notice?.[1])+button('post',k==='t_notice_new'?'공지 게시하기':'수정 내용 저장',true),(a,d,msg)=>{
    if(!val('name')||!val('body'))return msg('제목과 내용을 모두 입력하세요.')
    notice=[val('name'),val('body')];show('t_notice')
  }])
  register('t_notice t_notice_del t_notices t_lesson',(_,k)=>[panel(group)+(notice?panel(notice.join(' · '))+button('t_notice_edit','수정')+button(k==='t_notice_del'?'remove':'t_notice_del',k==='t_notice_del'?'공지 삭제하기':'삭제'):'등록된 공지가 없습니다.')+button('t_notice_new','공지 작성'),()=>{notice=null;show('t_notices')}])
  let course='이차함수 완성',modules=['교재 보기','문제 풀이'],published=false,stored=''
  register('t_course_new t_course_edit t_modules t_module',(val,k,r)=>[field('course','코스 제목',course)+'<label><input type="checkbox" name="pub" '+(published?'checked':'')+'> 학생에게 공개</label>'+
    modules.map((m,i)=>panel((i+1)+' · '+m)+(i?button('up'+i,'위로'):'')+button('del'+i,'삭제')).join('')+
    menu('type','모듈 유형',['교재 보기','문제 풀이','시험지 풀이','레벨 테스트'])+button('add','모듈 추가')+button('store','저장',true),(a,draw,msg)=>{
      course=val('course');published=r.querySelector('[name=pub]').checked
      if(a==='store'){
        if(!course||!modules.length)return msg('제목과 모듈을 하나 이상 입력하세요.')
        stored=course+' · '+(published?'공개':'비공개')+' · '+modules.join(' → ');show('t_courses');return
      }
      const i=Number(a.replace(/\D/g,''))
      if(a==='add')modules.push(val('type'))
      else if(a.startsWith('del'))modules.splice(i,1)
      else if(i>0)[modules[i-1],modules[i]]=[modules[i],modules[i-1]]
      draw()
    }])
  register('t_courses',()=>[panel(stored||'아직 체험에서 저장한 코스가 없습니다.')+button('t_course_new','새 코스')+button('t_course_edit','수정')])
})()
