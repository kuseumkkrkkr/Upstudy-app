// Anonymous course work uses the existing pack, with no sign-in or account writes.
function studyEntry(key, root) {
  const label = {home:'전체 단원에서 학습하기',learn:'전 단원 탐색',course:'전체 코스 찾기',
    mycourse:'전체 코스와 평가',text:'단원별 탐구 교재',book:'전체 문제집',hard:'수능 심화 7코스',
    library:'전체 교재와 문제집',level:'단원별 선수 진단',wrong:'평가 오답 다시 풀기'}[key]
  if(!label)return
  const a=document.createElement('a')
  a.href='#study'+(key==='hard'?'/final':key==='wrong'?'/review':'')
  a.className='studyEntry'
  a.textContent=label+'　↗'
  if(key==='home'||key==='learn')root.append(a)
  else root.prepend(a)
}

const openStudy=(()=>{
  let catalog, revision, query='', category='', latest='', mode='', serial=0
  const cache=new Map(), drafts=new Map(), passed=new Set(), reports=new Map()
  const path=(id,part)=>'study/'+id+(part?'/'+part:'')
  const label=c=>c.title.replace(/^수학 실험실 · |^수능 심화 · /,'')
  const progress=c=>c.modules.filter(m=>passed.has(path(c.id,m.id))).length
  const button=(action,name,cls='')=>'<button class="'+cls+'" data-study="'+action+'">'+esc(name)+'</button>'
  const jump=hash=>{history.replaceState(null,'','#'+hash);open(hash)}
  const bind=(root,key,fn)=>root.querySelector('[data-study="'+key+'"]').onclick=fn
  async function request(endpoint,body) {
    const response=await fetch('/backend/'+endpoint,{method:body?'POST':'GET',credentials:'omit',
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),
      ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
    if(response.status===409){catalog=null;cache.clear();throw Error('revision')}
    if(!response.ok)throw Error('unavailable')
    return response.json()
  }
  function frame(title,back,html,sheet){
    clearPadView()
    dialog.dataset.current='study'
    dialog.setAttribute('aria-label',title)
    dialog.innerHTML='<div class="top">'+(back?'<button id="goBack">← '+(back==='study'?'전체 단원':'단원으로')+'</button>':'<b>AIFlow　/　학습</b>')+
      '<button data-close>닫기</button></div><section class="'+(sheet?'trial ':'')+'studyPanel">'+html+'</section>'
    if(back)dialog.querySelector('#goBack').onclick=()=>jump(back)
    if(sheet){
      dialog.insertAdjacentHTML('beforeend','<div class="trialExtra companion"><div class="padSlot" data-key="study:'+esc(sheet)+'"></div></div>')
    }
    if(!dialog.open)dialog.showModal()
    prepareDetail(sheet?'practice':undefined)
    dialog.scrollTop=0
    const root=dialog.querySelector('.studyPanel')
    const h=root.querySelector('h2')
    if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
    return root
  }
  function listing(){
    const subjects=[...new Set(catalog.map(c=>c.subject))]
    const root=frame('전체 단원','',
      '<div class="studyCaption">중·고등 수학　/　'+catalog.length+'개 코스</div><h2>어떤 단원을 공부할까요?</h2>'+
      '<p>교재 탐구와 진단부터 단계별 평가까지 이어서 공부해요.</p>'+
      '<div class="studyFilters"><input type="search" placeholder="단원명 또는 과목 검색" aria-label="단원 검색"><select aria-label="과목"><option value="">모든 과목</option>'+
      subjects.map(s=>'<option>'+esc(s)+'</option>').join('')+'</select></div>'+
      '<div class="studyModes">'+button('all','전체')+button('active','학습 중')+button('review','오답')+button('done','완료')+'</div>'+
      '<p role="status"></p><div class="studyList"></div>')
    const search=root.querySelector('input'),select=root.querySelector('select')
    search.value=query;select.value=category
    const draw=()=>{
      for(const b of root.querySelectorAll('.studyModes button'))b.setAttribute('aria-pressed',String(b.dataset.study===(mode||'all')))
      const rows=catalog.filter(c=>{
        const keys=c.modules.map(m=>path(c.id,m.id))
        return (!category||category===c.subject)&&(c.title+c.subject+c.description).replace(/\s/g,'').includes(query.replace(/\s/g,''))&&
          (mode==='active'?progress(c)<2&&keys.some(k=>drafts.has(k)||reports.has(k)):
           mode==='done'?progress(c)===2:mode==='review'?keys.some(k=>reports.get(k)?.results.some(r=>!r.correct)):true)
      })
      root.querySelector('[role=status]').textContent=rows.length+'개 단원 · 평가 진도는 이 화면을 새로고침하면 초기화돼요.'
      const list=root.querySelector('.studyList')
      list.innerHTML=rows.length?rows.map(c=>'<button data-unit="'+esc(c.id)+'"><small>'+esc(c.subject)+'</small><b>'+esc(label(c))+'</b><span>'+
        (progress(c)===2?'완료':c.id===latest?'이어가기':progress(c)+' / 2 통과')+'　›</span></button>').join(''):
        '<p>'+(mode==='review'?'최근 채점에서 틀린 문제가 없어요.':'조건에 맞는 단원이 없어요.')+'</p>'+button('reset','전체 단원 보기')
      if(!rows.length)bind(root,'reset',()=>{mode=category=query='';listing()})
      for(const b of list.querySelectorAll('[data-unit]'))b.onclick=()=>jump(path(b.dataset.unit))
    }
    for(const b of root.querySelectorAll('.studyModes button'))b.onclick=()=>{mode=b.dataset.study;draw()}
    search.oninput=()=>{query=search.value;draw()}
    select.onchange=()=>{category=select.value;draw()}
    draw()
  }
  function detail(c){
    const root=frame(label(c),'study','<div class="studyCaption">'+esc(c.subject)+'　/　'+progress(c)+'단계 통과</div><h2>'+esc(label(c))+'</h2><p>'+esc(c.description)+'</p>'+
      '<div class="studyResources">'+[['explore','탐구 교재'],['diagnosis','선수 진단'],['workbook','문제집 6문항']].map(([v,l])=>
        '<button data-reader="'+v+'">'+l+' ↗</button>').join('')+'</div>'+
      '<h3>단계별 평가</h3><div class="studySteps">'+c.modules.map((m,i)=>{
        const key=path(c.id,m.id), report=reports.get(key)
        const state=drafts.has(key)?'이어서 풀기':report?'결과 보기':'시작하기'
        return '<button data-study="'+m.id+'"><span>0'+(i+1)+'</span><div><b>'+esc(m.title)+(passed.has(key)?'　✓ 통과':'')+'</b><small>'+m.estimated_minutes+'분 · 3문항 중 '+Math.ceil(3*m.pass_rate/100)+'개 이상</small></div><strong>'+state+' ›</strong></button>'
      }).join('')+'</div><p>제출 전까지 답을 바꿀 수 있어요. 채점은 서버에서 진행하며 계정에 반영되지 않아요.</p>')
    for(const m of c.modules)bind(root,m.id,()=>jump(path(c.id,m.id)))
    for(const b of root.querySelectorAll('[data-reader]'))b.onclick=()=>{
      const lab=frame(label(c),path(c.id),'<iframe class="studyReader" title="'+esc(b.textContent)+'" src="/lab/?unit='+encodeURIComponent(c.id)+'&amp;view='+b.dataset.reader+'"></iframe>')
      lab.classList.add('readingLab')
    }
  }
  function report(c,m,key,items){
    const result=reports.get(key)
    const root=frame('채점 결과',path(c.id),'<div class="studyCaption">'+esc(label(c))+' · '+esc(m.title)+'</div><h2>'+result.correct+' / '+result.total+' 정답　'+(result.passed?'통과':'다시 도전')+'</h2>'+
      '<p>서버 채점 완료 · '+progress(c)+' / 2단계 통과</p><div class="studyModes">'+button('again','새 회차 풀기')+button('continue',result.passed&&m.id==='step1'?'다음 단계':'단원으로','primary')+'</div>'+
      result.results.map((r,i)=>'<details class="studySolution" '+(r.correct?'':'open')+'><summary>'+(i+1)+'번　'+(r.correct?'정답':'오답')+' · 내 답 '+esc(items[i].opts[result.answers[i].index])+'</summary><p>'+esc(items[i].q)+'</p><b>정답　'+esc(items[i].opts[r.answer])+'</b><p>'+esc(r.explanation)+'</p></details>').join(''))
    bind(root,'again',()=>retry(c,m,0))
    bind(root,'continue',()=>jump(path(c.id,result.passed&&m.id==='step1'?'step2':'')))
  }
  function retry(c,m,i){
    const key=path(c.id,m.id)
    const draft=drafts.get(key)||{answers:[],index:i}
    draft.index=i
    drafts.set(key,draft);jump(key)
  }
  function exercise(c,m,key,items){
    latest=c.id
    if(!drafts.has(key)&&reports.has(key))return report(c,m,key,items)
    const draft=drafts.get(key)||{answers:[],index:0}
    drafts.set(key,draft)
    const i=draft.index,item=items[i]
    const root=frame(label(c),path(c.id),
      '<div class="practiceMeta"><b>'+esc(label(c))+'</b><span>'+esc(m.title)+'</span></div>'+
      '<div class="studyNumbers">'+items.map((q,j)=>'<button data-study="q'+j+'" aria-current="'+(i===j?'step':'false')+'">'+(j+1)+'번 · '+(draft.answers[j]===undefined?'미응답':'보기 '+(draft.answers[j]+1))+'</button>').join('')+'</div>'+
      answerBlock(item,draft.answers[i])+'<p role="status"></p>'+button('next','다음 문제','primary'),item.id)
    const choices=root.querySelectorAll('.choiceSet button'),next=root.querySelector('[data-study=next]'),status=root.querySelector('[role=status]')
    const missing=()=>items.findIndex((_,j)=>draft.answers[j]===undefined)
    const update=()=>{
      choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(draft.answers[i]===j)))
      next.textContent=missing()===-1?'3문항 제출하고 채점하기':'다음 문제'
      next.disabled=draft.answers[i]===undefined
      status.textContent=next.disabled?'답을 선택해 주세요.':'제출 전까지 답을 바꿀 수 있어요.'
    }
    items.forEach((_,j)=>bind(root,'q'+j,()=>{draft.index=j;exercise(c,m,key,items)}))
    choices.forEach((b,j)=>b.onclick=()=>{
      draft.answers[i]=j
      root.querySelector('[aria-current=step]').textContent=(i+1)+'번 · 보기 '+(j+1)
      update()
    })
    update()
    next.onclick=async()=>{
      if(missing()!==-1){draft.index=missing();return exercise(c,m,key,items)}
      const answers=items.map((q,j)=>({id:q.id,index:draft.answers[j]}))
      const seq=serial
      status.textContent='서버에서 채점 중이에요…'
      root.querySelectorAll('button').forEach(b=>b.disabled=true)
      try{
        const result=await request(key,{answers,revision})
        if(!root.isConnected||!dialog.open||serial!==seq)return
        if(!Array.isArray(result.results)||result.results.length!==items.length)throw Error('format')
        reports.set(key,{...result,answers});drafts.delete(key)
        if(result.passed)passed.add(key)
        result.results.forEach((r,j)=>studyStatus.logUnit?.({id:items[j].id,topic:label(c),title:m.title+' '+(j+1)+'번',text:items[j].q,answer:items[j].opts[answers[j].index],ok:r.correct,why:r.explanation,reopen:()=>retry(c,m,j)}))
        report(c,m,key,items)
      }catch(e){
        if(!root.isConnected)return
        if(e.message==='revision'){status.textContent='문항이 바뀌었어요. 단원으로 돌아가 다시 여세요.';return}
        root.querySelectorAll('button').forEach(b=>b.disabled=false)
        status.textContent='채점하지 못했어요. 선택한 답은 그대로예요.'
        next.textContent='다시 제출하기'
      }
    }
  }
  async function open(hash){
    const seq=++serial
    const [,id,part]=hash.split('/')
    const loading=frame('학습 자료 준비','','<p role="status">학습 자료를 불러오고 있어요…</p>')
    try{
      if(!catalog){
        const data=await request('study/courses')
        if(seq!==serial||!loading.isConnected||!dialog.open)return
        if(revision&&revision!==data.revision){drafts.clear();reports.clear();passed.clear();cache.clear()}
        catalog=data.items;revision=data.revision
      }
      if(id==='final'){category='수능 심화';mode=query=''}
      if(id==='review'){category=query='';mode='review'}
      const c=catalog.find(x=>x.id===id)
      if(!c)return listing()
      const m=c.modules.find(x=>x.id===part)
      if(!m)return detail(c)
      const key=path(id,part)
      if(!cache.has(key)){
        const data=await request(key)
        if(seq!==serial||!loading.isConnected||!dialog.open)return
        if(data.revision!==revision){catalog=null;throw Error('revision')}
        cache.set(key,data.items)
      }
      exercise(c,m,key,cache.get(key))
    }catch(e){
      if(seq!==serial||!loading.isConnected||!dialog.open)return
      loading.innerHTML='<h2>자료를 열지 못했어요</h2><p>연결 상태를 확인하고 다시 시도하세요.</p>'+button('retry','다시 불러오기','primary')
      bind(loading,'retry',()=>open(hash))
    }
  }
  return open
})()

window.addEventListener('message',event=>{
  const frame=dialog.querySelector('iframe.studyReader')
  const id=event.data?.studyCourse
  if(event.origin!==location.origin||!dialog.open||!frame||event.source!==frame.contentWindow||
    typeof id!=='string'||!/^lab-v1-[a-z0-9-]+$/.test(id))return
  history.replaceState(null,'','#study/'+id)
  openStudy('study/'+id)
})
