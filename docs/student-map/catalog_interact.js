;(()=>{
 const display=(root,html)=>{root.innerHTML=html}
 const courses=[
  ['이차함수의 그래프','고등','추천','꼭짓점과 대칭축으로 최솟값을 찾아요.','unit'],
  ['좌표와 그래프','중학','완료 코스','점의 위치를 좌표로 나타내요.','coursecomplete'],
  ['수열과 이산 추론','수능 심화','배정됨','수열의 규칙과 조건을 비교해요.','hard'],
  ['완전제곱식','고등','수강 중','식을 정리해 이차함수의 축을 구해요.','diag']
 ]
 const items=[
   ['이차함수의 그래프','교재','read'],['꼭짓점과 최솟값','문제집','work'],['공통수학 · 이차함수','코스','mycourse'],
   ['그래프 읽기','시험지','preview']
 ]
 const offers=[['최솟값과 최댓값','문제세트','work'],['함수의 대칭성','코스','course'],['그래프 실전 1회','시험지','preview']]
 let chosen=courses[0],offer=offers[0]
 const hiddenCourses=new Set()
 live.deletecourse=root=>{
   const target=chosen
   display(root,'<p>'+esc(target[0])+' 코스를 내 목록에서 제외할까요? 학습 기록은 유지돼요.</p><button>삭제 확인</button>'+to('mycourse','취소'))
   root.querySelector('button').onclick=()=>{
     const ix=courses.indexOf(target)
     if(ix<0)return show('mycourse')
     hiddenCourses.add(target)
     root.innerHTML='<p role="status">목록에서 제외했어요.</p><button>실행 취소</button>'+to('mycourse','내 코스')
     root.querySelector('button').onclick=()=>{hiddenCourses.delete(target);show('mycourse')}
   }
 }
 const to=(id,name)=>'<button data-to="'+id+'">'+esc(name)+'</button>'
 for(const key of ['course','mycourse','market','library','text','book','pick']){
   live[key]=root=>{
     const market=key==='market',lib=key==='library',personal=key==='mycourse'
     const rows=market?offers:lib?items:courses,index=personal?2:1
     const filters=['전체',...new Set(rows.map(row=>row[index]))]
     display(root,({text:'<b>읽을 교재 선택</b>',book:'<b>풀 문제집 선택</b>',pick:'<b>연습할 단원 선택</b>'}[key]||'')+'<label>제목과 분류 검색<input type="search" placeholder="검색어를 입력하세요"></label><div class="flex">'+filters.map(f=>'<button>'+f+'</button>').join('')+'</div><div role="status"></div>')
     const found=root.querySelector('[role=status]'),q=root.querySelector('input')
     let active='전체'
     function renderList(){
       root.querySelectorAll('.flex button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===active))
       found.replaceChildren()
       for(const row of rows){
         if(personal&&hiddenCourses.has(row))continue
         if((active!=='전체'&&row[index]!==active)||!row.slice(0,rows===courses?4:2).join(' ').includes(q.value.trim()))continue
         const b=document.createElement('button')
         b.className='navrow'
         b.innerHTML='<span>'+esc(row[0])+'<br><small>'+esc(row[1]+(rows===courses?' · '+row[2]:''))+'</small></span>'
         b.onclick=()=>{
           if(market){offer=row;show('listing');return}
           if(lib){show(row[2]);return}
           chosen=row
           if(key==='course'||personal)return show('detail')
           show(row===courses[0]?(key==='text'?'read':'work'):row===courses[1]?'graphs':row[4])
         }
         found.append(b)
       }
       if(!found.childElementCount){
         found.innerHTML='<p>조건에 맞는 자료가 없어요.</p><button>검색 초기화</button>'
         found.querySelector('button').onclick=()=>{active='전체';q.value='';renderList()}
       }
     }
     q.oninput=renderList
     root.querySelectorAll('.flex button').forEach(b=>b.onclick=()=>{active=b.textContent;renderList()})
     renderList()
   }
 }
 live.detail=root=>{
   display(root,'<h3>'+chosen[0]+'</h3><p>'+chosen[3]+'</p><p>'+chosen[2]+' · '+chosen[1]+'</p><button class="primary">'+(chosen[2]==='추천'?'코스 등록':'코스 열기')+'</button>'+to('mycourse','목록으로')+(chosen[2]==='수강 중'&&!hiddenCourses.has(chosen)?to('deletecourse','내 목록에서 제외'):''))
   root.querySelector('button').onclick=()=>{
     hiddenCourses.delete(chosen);if(chosen[2]==='추천')chosen[2]='수강 중'
     show('path')
   }
 }
 live.path=root=>{
   display(root,'<h3>'+chosen[0]+'</h3><p>'+chosen[3]+'</p>'+to(chosen[4],'학습 시작')+to('mycourse','내 코스'))
 }
 live.listing=root=>{
   const added=items.includes(offer)
   display(root,'<h3>'+offer[0]+'</h3><p>'+offer[1]+' · 무료 예시 자료</p><button class="primary">'+(added?'자료실 열기':'내 자료에 추가')+'</button>'+to(offer[2],'미리보기'))
   root.querySelector('button').onclick=()=>{if(!added)items.push(offer);show('library')}
 }
 let a=1,h=2,v=1
 live.graph=root=>{
   display(root,'<svg viewBox="0 0 300 240" width="100%" style="max-height:clamp(112px,22vh,300px)" aria-label="좌표 평면"><path d="M0 120H300M150 0V240" stroke="#999"/><polyline fill="none" stroke="#1f50ed" stroke-width="2.5"/></svg><output></output>'+['계수 a','좌우 이동 h','상하 이동 k'].map((l,i)=>'<label>'+l+'<input type="range" min="-4" max="4" value="'+[a,h,v][i]+'"></label>').join('')+'<button>초기화</button>')
   const update=()=>{
     ;[a,h,v]=[...root.querySelectorAll('input')].map(x=>Number(x.value))
     const points=Array.from({length:301},(_,i)=>[i,120-18*(a*((i-150)/18-h)**2+v)].join(','))
     root.querySelector('polyline').setAttribute('points',points.join(' '))
     root.querySelector('output').textContent='y = '+a+'(x '+(h<0?'+ ':'− ')+Math.abs(h)+')² '+(v<0?'− ':'+ ')+Math.abs(v)
   }
   root.oninput=update
   root.querySelector('button').onclick=()=>{a=1;h=v=0;live.graph(root)}
   update()
 }
 const money=[['기초반 수강료',120000],['교재 인쇄',-18000]]
 live.t_entry=root=>{
   display(root,'<label>유형<select><option>수입</option><option>지출</option></select></label><label>항목명<input maxlength="40"></label><label>금액 (원)<input type="number" min="1"></label><button class="primary">예시 장부에 저장</button><output></output>')
   root.querySelector('button').onclick=()=>{
     const [name,num]=root.querySelectorAll('input'),n=Number(num.value)
     if(!name.value.trim()||!Number.isSafeInteger(n)||n<=0){root.querySelector('output').textContent='항목명과 1원 이상의 정수를 입력하세요.';return}
     money.push([name.value.trim(),root.querySelector('select').selectedIndex?-n:n]);show('t_ledger')
   }
 }
 live.t_ledger=live.t_finance=root=>{
   const fmt=n=>n.toLocaleString('ko-KR')+'원'
   display(root,'<h3>예시 잔액 · '+fmt(money.reduce((sum,x)=>sum+x[1],0))+'</h3>'+money.map(([name,n])=>'<div class="panel">'+esc(name)+' · '+fmt(n)+' <button>삭제</button></div>').join('')+to('t_entry','항목 추가'))
   root.querySelectorAll('.panel button').forEach((b,i)=>b.onclick=()=>{
     const [name,value]=money[i]
     const confirm=document.createElement('section')
     confirm.className='panel'
     confirm.innerHTML='<p>'+esc(name)+' · '+fmt(value)+' 기록을 삭제할까요?</p><button>취소</button> <button>장부에서 삭제</button>'
     root.querySelectorAll('.panel button').forEach(x=>x.disabled=true)
     root.prepend(confirm)
     const [cancel,remove]=confirm.querySelectorAll('button')
     cancel.onclick=()=>{confirm.remove();root.querySelectorAll('.panel button').forEach(x=>x.disabled=false);b.focus()}
     remove.onclick=()=>{money.splice(i,1);live.t_ledger(root)}
     cancel.focus()
   })
 }
})()
