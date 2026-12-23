;(()=>{
  const button=(l,k)=>'<button data-to="'+k+'">'+esc(l)+'</button>'
  const learner={grade:'고1',track:'공통수학'}
  for(const k of ['loginerror','t_autherror']){
    live[k]=(root,s)=>{
      const staff=k.startsWith('t_')
      root.innerHTML='<p role="alert">로그인 정보를 확인할 수 없어요. '+(staff?'교사':'학생')+' 계정인지 확인하고 다시 시도하세요.</p><button class="primary" data-to="'+(staff?'t_login':'login')+'">로그인 다시 시도</button>'+button('다른 역할 선택','outside')+button('회원가입',staff?'t_signup':'signup')
    }
  }
  live.signup=root=>{
    root.innerHTML='<label>학년<select>'+['중1','중2','중3','고1','고2','고3'].map(v=>'<option '+(learner.grade===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label><p></p>'+button('다음','account')
    const select=root.querySelector('select')
    select.onchange=()=>{
      learner.grade=select.value
      learner.track=learner.grade.startsWith('중')?'중학 수학':learner.grade==='고1'?'공통수학':'대수 · 미적분'
      root.querySelector('p').textContent='추천 과정 · '+learner.track
    }
    select.onchange()
  }
  for(const key of ['account','t_signup'])live[key]=root=>{
    root.innerHTML='<p>체험용 예시만 선택할 수 있어요.</p><label>계정<select><option>이미 사용 중인 아이디</option><option>새 아이디</option></select></label><label>비밀번호 확인<select><option>일치</option><option>불일치</option></select></label><button class="primary">계속</button><output role="status"></output>'
    root.querySelector('button').onclick=()=>{
      const [id,pw]=root.querySelectorAll('select')
      if(id.selectedIndex&&!pw.selectedIndex)return show(key==='account'?'confirm':'t_auth')
      root.querySelector('output').textContent=id.selectedIndex?'비밀번호가 일치하지 않아요.':'이미 사용 중이에요. 새 아이디를 선택하세요.'
    }
  }
  live.confirm=root=>{
    root.innerHTML='<div class="panel">student01 · '+learner.grade+' · '+learner.track+'</div><label><input type="checkbox"> 이용 안내에 동의합니다</label><button class="primary" disabled data-to="home">가입 완료 체험</button>'
    root.querySelector('input').onchange=e=>root.querySelector('button').disabled=!e.target.checked
  }
  const codeStates={
    p_login:'체험 코드를 선택해 주세요. 실제 코드는 입력하지 마세요.',
    p_required:'코드가 비어 있어요. 먼저 아래에서 체험 코드를 선택하세요.',
    p_invalid:'이 코드는 유효하지 않아요. 최신 코드를 확인하거나 담당 교사에게 재발급을 요청하세요.',
    p_unlinked:'아직 자녀 연결 승인이 없어요. 담당 교사에게 연결을 요청한 후 다시 확인하세요.',
    p_reset:'조회를 종료했어요. 다시 보려면 접속 코드를 선택하세요.'
  }
  for(const [k,message] of Object.entries(codeStates))live[k]=root=>{
    root.innerHTML='<p role="status">'+message+'</p><label>체험용 접속 코드<select><option>코드 선택</option><option>유효한 코드</option><option>유효하지 않은 코드</option><option>연결된 자녀 없음</option><option>서비스 중단</option></select></label><button disabled class="primary">확인</button>'+button('역할 선택','outside')
    const code=root.querySelector('select'),check=root.querySelector('button')
    code.onchange=()=>check.disabled=!code.selectedIndex
    check.onclick=()=>show(['p_required','p_loading','p_invalid','p_unlinked','p_unavailable'][code.selectedIndex])
  }
  live.p_unavailable=r=>r.innerHTML='<p>서비스 점검 중에는 코드를 다시 발급받을 필요가 없어요.</p>'+button('접속 다시 시도','p_login')+button('나가기','outside')
  live.p_error=r=>r.innerHTML='<p>연결이 끊겨 학습 기록을 가져오지 못했어요. 연결 상태를 확인하세요.</p>'+button('다시 불러오기','p_loading')+button('조회 종료','p_reset')
  live.p_picker=root=>{
    root.innerHTML='<label>자녀 선택<select><option>자녀 1 · 학습 기록 있음</option><option>자녀 2 · 학습 기록 없음</option></select></label><button class="primary">현황 열기</button>'
    root.querySelector('button').onclick=()=>show(root.querySelector('select').selectedIndex?'p_empty':'p_dashboard')
  }
  live.home=root=>{
    root.innerHTML='<progress max="6" value="2"></progress><button class="primary" data-demo="practice">이차함수 연습하기</button>'+button('오늘 마감 과제','assign')
  }
  const checked=new Set()
  live.tasks=root=>{
    const tasks=['과제 제출 확인','단원 복습']
    root.innerHTML=tasks.map(t=>'<label><input type="checkbox" '+(checked.has(t)?'checked':'')+'> '+t+'</label>').join('')+'<output></output>'
    const update=()=>root.querySelector('output').textContent=checked.size+' / 2 완료'
    root.querySelectorAll('input').forEach((input,i)=>input.onchange=()=>{checked[input.checked?'add':'delete'](tasks[i]);update()})
    update()
  }
  live.notes=root=>{
    root.innerHTML='<label>단원 메모<textarea placeholder="첫 메모를 적어 보세요">'+esc(trial.note)+'</textarea></label><output></output>'
    root.querySelector('textarea').oninput=e=>{trial.note=e.target.value;root.querySelector('output').textContent='교재 메모와 연결됨 · 이 탭에서만 유지'}
  }
})()
;(()=>{
 let removed=null,activeBlock=0,savedBook=null
 const kinds=['본문','대제목','소주제','수식','이미지','문제','그래프','구분선']
 live.t_types=root=>{
   if(!book.blocks.length){
     root.innerHTML='<p>유형을 바꿀 블록이 없어요.</p><button data-to="t_slash">블록 추가</button>'
     return
   }
   const options=items=>items.map(t=>'<option>'+esc(t)+'</option>').join('')
   root.innerHTML='<label>변경할 블록<select>'+options(book.blocks.map(([kind,v],i)=>(i+1)+' · '+kind+' · '+v.slice(0,28)))+'</select></label><label>새 유형<select>'+options(kinds)+'</select></label><p>내용과 순서는 유지돼요.</p><button class="primary">유형 적용</button><button data-to="t_bookedit">취소</button>'
   const [which,type]=root.querySelectorAll('select')
   which.selectedIndex=Math.min(activeBlock,book.blocks.length-1)
   which.onchange=()=>{type.value=book.blocks[which.selectedIndex][0]}
   which.onchange()
   root.querySelector('button').onclick=()=>{
     book.blocks[which.selectedIndex][0]=type.value
     show('t_bookedit')
   }
 }
 const book={name:'이차함수 탐구',subtitle:'그래프 읽기',blocks:[['대제목','꼭짓점과 대칭축'],['수식','y = (x − 2)² + 1']]}
 for(const key of ['t_body','t_title','t_sub','t_math','t_question','t_graph','t_image','t_line']){
   live[key]=(root,s)=>{
     const name=s.title.replace(' 블록','')
     root.innerHTML='<label>'+esc(name)+'<textarea placeholder="예시 내용을 작성해 보세요"></textarea></label><button class="primary">교재에 추가</button><output></output>'
     root.querySelector('button').onclick=()=>{
       const value=root.querySelector('textarea').value.trim()
       if(!value&&key!=='t_line'){root.querySelector('output').textContent='내용을 입력해 주세요.';return}
       book.blocks.push([name,value||'────────']);show('t_bookedit')
     }
   }
 }
 for(const key of ['t_book','t_bookedit','t_preview'])live[key]=root=>{
   const preview=key==='t_preview'
   function paint(){
     root.innerHTML=preview?'<h3>'+esc(book.name)+'</h3><p>'+esc(book.subtitle)+'</p>':'<label>교재 제목<input value="'+esc(book.name)+'"></label><label>부제목<input value="'+esc(book.subtitle)+'"></label>'
     if(!preview)root.querySelectorAll('input').forEach((el,i)=>el.oninput=()=>book[i?'subtitle':'name']=el.value)
     if(!preview&&removed){
       const msg=document.createElement('div')
       msg.setAttribute('role','status')
       msg.textContent=removed.block[0]+' 블록을 뺐어요. '
       const undo=document.createElement('button')
       undo.textContent='실행 취소'
       undo.onclick=()=>{book.blocks.splice(removed.index,0,removed.block);removed=null;paint()}
       msg.append(undo);root.append(msg)
     }
     book.blocks.forEach(([name,v],i)=>{
       const box=document.createElement('div');box.className='panel'
       box.innerHTML='<small>'+esc(name)+'</small><p>'+esc(v)+'</p>'
       if(!preview){
         const up=document.createElement('button'),del=document.createElement('button')
         up.textContent='위로';up.disabled=!i
         up.onclick=()=>{book.blocks.splice(i-1,0,...book.blocks.splice(i,1));paint()}
         del.textContent='빼기';del.onclick=()=>{removed={block:book.blocks.splice(i,1)[0],index:i};paint();root.querySelector('[role=status] button').focus()}
         const edit=document.createElement('button')
         edit.textContent='수정'
         edit.onclick=()=>{
           root.querySelectorAll('button').forEach(b=>b.disabled=true)
           root.querySelectorAll('input').forEach(b=>b.disabled=true)
           const input=document.createElement('textarea'),save=document.createElement('button'),cancel=document.createElement('button')
           input.value=v;input.setAttribute('aria-label',name+' 내용')
           save.textContent='변경 저장';cancel.textContent='취소'
           save.onclick=()=>{
             if(!input.value.trim()){input.setCustomValidity('내용을 입력하세요.');input.reportValidity();return}
             book.blocks[i]=[name,input.value.trim()];paint()
           }
           input.oninput=()=>input.setCustomValidity('')
           cancel.onclick=paint
           box.replaceChildren(input,save,cancel);input.focus()
         }
         const change=document.createElement('button')
         change.textContent='유형 변경'
         change.onclick=()=>{activeBlock=i;show('t_types')}
         box.append(edit,change,up,del)
       }
       root.append(box)
     })
     if(preview){
       root.insertAdjacentHTML('beforeend','<button data-to="t_bookedit">편집으로</button><button data-to="t_toc">목차</button><button data-to="t_booksearch">교재 검색</button>')
       return
     }
     const saveBar=document.createElement('div')
     saveBar.innerHTML='<div class="editorActions"><button data-to="t_slash">＋ 블록 추가</button><button data-to="t_preview">학생 화면 미리보기</button><button class="primary">저장</button></div><output role="status"></output>'
     const status=saveBar.querySelector('output')
     const update=()=>status.textContent=JSON.stringify(book)===savedBook?'이 탭에 저장됨':savedBook?'저장하지 않은 변경사항':'새로고침 전까지 이 탭에서만 유지돼요.'
     saveBar.querySelector('.primary').onclick=()=>{
       if(!book.name.trim()||!book.blocks.length){
         status.textContent='교재 제목과 블록 한 개 이상이 필요해요.'
         root.querySelector('input').focus()
         return
       }
       savedBook=JSON.stringify(book);update()
     }
     root.oninput=()=>{if(!root.querySelector('.panel textarea'))update()}
     root.prepend(saveBar);update()
   }
   paint()
 }
})()
