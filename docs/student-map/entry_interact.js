;(()=>{
  const button=(l,k)=>'<button data-to="'+k+'">'+esc(l)+'</button>'
  const learner={grade:'고1',track:'공통수학'}
  for(const k of ['login','loginerror','t_login','t_autherror']){
    live[k]=(root,s)=>{
      const staff=k.startsWith('t_')
      root.innerHTML='<p>체험 계정으로 로그인</p><div class="panel">'+(staff?'teacher01':'student01')+'　·　••••••••</div><button class="primary" data-to="'+(staff?'t_home':'home')+'">로그인</button> '+button('인증 오류 재현',staff?'t_autherror':'loginerror')+button('회원가입',staff?'t_signup':'signup')+(staff?button('학생으로 전환','login'):button('계정 없이 체험','read'))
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
  for(const k of ['p_login','p_required','p_invalid','p_unlinked','p_unavailable','p_error','p_reset']){
    live[k]=root=>{
      root.innerHTML='<label>체험용 접속 코드<select><option>코드 선택</option><option>유효한 코드</option><option>유효하지 않은 코드</option><option>연결된 자녀 없음</option><option>서비스 중단</option></select></label><button class="primary">확인</button>'
      root.querySelector('button').onclick=()=>show(['p_required','p_loading','p_invalid','p_unlinked','p_unavailable'][root.querySelector('select').selectedIndex])
    }
  }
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
     book.blocks.forEach(([name,v],i)=>{
       const box=document.createElement('div');box.className='panel'
       box.innerHTML='<small>'+esc(name)+'</small><p>'+esc(v)+'</p>'
       if(!preview){
         const up=document.createElement('button'),del=document.createElement('button')
         up.textContent='위로';up.disabled=!i
         up.onclick=()=>{book.blocks.splice(i-1,0,...book.blocks.splice(i,1));paint()}
         del.textContent='빼기';del.onclick=()=>{book.blocks.splice(i,1);paint()}
         box.append(up,del)
       }
       root.append(box)
     })
     root.insertAdjacentHTML('beforeend',preview?'<button data-to="t_bookedit">편집으로</button>':'<button data-to="t_slash">＋ 블록 추가</button><button class="primary" data-to="t_preview">학생 화면 미리보기</button>')
   }
   paint()
 }
})()
