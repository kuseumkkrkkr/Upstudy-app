// Local, disposable exercises. No persistent storage or network operations.
const friendState={}
const studyGroup={name:'수요일 수학 모임'}
;(() => {
  const button = (id, label, primary=false) => '<button type="button" data-tool="'+id+'"'+(primary?' class="primary"':'')+'>'+esc(label)+'</button>'
  const row = (...items) => '<div class="flex">'+items.join('')+'</div>'
  const bind = (root, actions) => {
    for(const b of root.querySelectorAll('[data-tool]')) b.onclick=actions[b.dataset.tool]
  }
  for(const key of ['pad','quick','pen','clearpad']){
    live[key]=root=>{root.textContent='풀이 노트'}
  }
  function clock(root,focus) {
    let up=false,minutes=focus?30:10,base=minutes*60,since=null,unlock=0,laps=[]
    const fmt=n=>[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':')
    const now=()=>performance.now()
    const value=()=>Math.max(0,base+(up?1:-1)*(since===null?0:Math.floor((now()-since)/1000)))
    function render(msg=''){
      const running=since!==null
      root.innerHTML=(focus||running?'':row(button('down','타이머',!up),button('up','스톱워치',up)))+
        '<div class="panel"><strong style="font:700 32px monospace" data-clock>'+fmt(value())+'</strong><div role="status">'+esc(msg)+'</div></div>'+
        (!up&&!running?'<label>시간(분)<input type="number" min="'+(focus?30:1)+'" max="720" step="'+(focus?30:1)+'" value="'+minutes+'"></label>':'')+
        (unlock?row(button('cancel','해제 취소')):row(button('go',running?(focus?'집중 해제':'일시정지'):focus?'집중 시작':'시작',true),
          !focus?button('reset','초기화'):'',!focus&&running?button('more',up?'랩 추가':'+5분'):''))+
        laps.map((n,i)=>'<div>랩 '+(i+1)+' · '+fmt(n)+'</div>').reverse().join('')
      const input=root.querySelector('input')
      if(input)input.oninput=()=>{
        if(input.value && input.checkValidity()){
          minutes=Number(input.value);base=minutes*60
          root.querySelector('[data-clock]').textContent=fmt(base)
        }
      }
      bind(root,{
        up:()=>{up=true;base=0;render()},down:()=>{up=false;base=minutes*60;laps=[];render()},
        go:()=>{
          if(input&&(!input.value||!input.checkValidity())){input.required=true;input.reportValidity();return}
          if(focus&&running)unlock=now()+3000
          else if(running){base=value();since=null}
          else since=now()
          render()
        },
        more:()=>{if(up)laps.push(value());else{base+=300;minutes+=5}render()},
        reset:()=>{base=up?0:minutes*60;since=null;laps=[];render()},
        cancel:()=>{unlock=0;render()}
      })
    }
    render()
    const host=root.closest('dialog')
    const id=setInterval(()=>{
      if(!root.isConnected || (host&&!host.open) || !root.querySelector('[data-clock]')){clearInterval(id);return}
      if(since===null)return
      const n=value()
      root.querySelector('[data-clock]').textContent=fmt(n)
      if(unlock)root.querySelector('[role=status]').textContent=Math.max(0,Math.ceil((unlock-now())/1000))+'초 후 종료'
      if((!up&&!n)||(unlock&&now()>=unlock)){
        const msg=unlock?'집중을 해제했어요.':'시간이 끝났어요.'
        since=null;unlock=0;base=minutes*60;render(msg)
      }
    },200)
  }
  live.timer=root=>clock(root,false)
  live.focus=root=>clock(root,true)

  let day='2026-06-10'
  const events=[{day,start:'18:00',end:'19:00',title:'이차함수 복습'}]
  const removed=[]
  function calendar(root,s){
    const month=s.k==='month'
    root.innerHTML=row(button('cal','일간',!month),button('month','월간',month))+
      '<label>날짜<input type="date" value="'+day+'"></label><div class="panel"></div><div role="status"></div>'+button('add','개인 일정 추가',true)
    const list=root.querySelector('.panel'),status=root.querySelector('[role=status]')
    const draw=()=>{
      if(month){
        const counts=new Map()
        for(const e of events)if(e.day.startsWith(day.slice(0,7)))counts.set(e.day,(counts.get(e.day)||0)+1)
        list.innerHTML=[...counts.keys()].sort().map(d=>button(d,d+' · '+counts.get(d)+'건')).join('')||'이번 달 일정이 없습니다.'
        list.querySelectorAll('button').forEach(b=>b.onclick=()=>{day=b.dataset.tool;show('date')})
      }else{
        list.innerHTML=events.map((e,i)=>e.day===day?'<p>'+esc(e.start+'~'+e.end+' '+e.title)+' '+button(i,'삭제')+'</p>':'').join('')||'선택한 날짜의 일정이 없습니다.'
        list.querySelectorAll('button').forEach(b=>b.onclick=()=>{
          removed.push(events.splice(Number(b.dataset.tool),1)[0]);draw()
          status.querySelector('button').focus()
        })
      }
      const item=removed.at(-1)
      status.innerHTML=item?esc(item.day+' · '+item.title+' 삭제됨 ')+button('undo','실행 취소'):''
      if(item)status.querySelector('button').onclick=()=>{
        removed.pop()
        if(!events.some(e=>e.day===item.day&&e.start===item.start&&e.title===item.title))events.push(item)
        events.sort((a,b)=>a.start.localeCompare(b.start))
        day=item.day;show('date')
      }
    }
    root.querySelector('input').onchange=e=>{if(e.target.value){day=e.target.value;draw()}else e.target.value=day}
    bind(root,{cal:()=>show('cal'),month:()=>show('month'),add:()=>show('event')})
    draw()
  }
  live.cal=live.month=live.date=calendar
  live.event=root=>{
    root.innerHTML='<label>일정 제목<input maxlength="60" value="다항식 오답 정리"></label><label>날짜<input type="date" value="'+day+'"></label><label>시작<input type="time" value="17:00"></label><label>종료<input type="time" value="17:30"></label><div role="status"></div>'+button('save','일정 저장',true)+button('cancel','취소')
    bind(root,{cancel:()=>show('cal'),save:()=>{
      const [title,d,start,end]=Array.from(root.querySelectorAll('input'),x=>x.value.trim())
      const out=root.querySelector('[role=status]')
      if(!title||!d||!start||!end||start>=end){out.textContent='제목과 날짜를 확인하고 종료 시간을 시작보다 늦게 정하세요.';return}
      if(events.some(x=>x.day===d&&x.start===start&&x.title===title)){out.textContent='같은 날짜와 시간에 이미 등록된 일정이에요.';return}
      day=d;events.push({day,start,end,title});events.sort((a,b)=>a.start.localeCompare(b.start));show('cal')
    }})
  }
  const friends=['math01','math02'],received=['math03'],sent=['math04']
  live.friends=root=>{
    root.innerHTML='<label>친구 검색<input type="search" placeholder="예시 친구 검색"></label><div class="panel"></div>'+row(button('requests','받은 요청 '+received.length),button('add','친구 추가'))
    const input=root.querySelector('input'),out=root.querySelector('.panel')
    input.oninput=()=>{
      out.innerHTML=friends.filter(x=>x.includes(input.value.trim())).map(x=>row(button(x,x+' · 대화'),button('menu'+x,'친구 메뉴'))).join(' ')||'일치하는 친구가 없어요.'
      for(const b of out.querySelectorAll('button'))b.onclick=()=>{const menu=b.dataset.tool.startsWith('menu');peer=menu?b.dataset.tool.slice(4):b.dataset.tool;show(menu?'friendmenu':'chat')}
    }
    input.oninput()
    bindNav(root)
  }
  function bindNav(root){
    for(const b of root.querySelectorAll('[data-tool]'))if(!b.onclick)b.onclick=()=>show(b.dataset.tool)
  }
  live.add=root=>{
    root.innerHTML='<label>체험 친구<select><option>math03</option><option>math04</option><option>math05</option></select></label>'+button('send','친구 요청 보내기',true)+'<output role="status"></output>'+button('requests','요청 확인')
    bind(root,{send:()=>{
      const name=root.querySelector('select').value
      const note=root.querySelector('output')
      if(friends.includes(name))note.textContent='이미 친구예요.'
      else if(received.includes(name))note.textContent='받은 요청에서 수락하세요.'
      else if(sent.includes(name))note.textContent='이미 보낸 요청이 있어요.'
      else{sent.push(name);note.textContent=name+'에게 요청했어요.'}
    }})
    bindNav(root)
  }
  live.requests=root=>{
    root.innerHTML='<b>받은 요청</b>'+(received.length?received.map(x=>row(x,button('accept','수락'),button('decline','거절'))).join(''):'<p>받은 요청이 없어요.</p>')+
      '<p>보낸 요청</p>'+(sent.length?sent.map((x,i)=>row(x,button(i,'요청 취소'))).join(''):'<p>보낸 요청이 없어요.</p>')+button('friends','친구 목록')
    bind(root,{accept:()=>{friends.push(received.shift());live.requests(root)},decline:()=>{received.shift();live.requests(root)},
      ...Object.fromEntries(sent.map((_,i)=>[i,()=>{sent.splice(i,1);live.requests(root)}]))})
    bindNav(root)
  }
  let peer='math01'
  const chats=new Map([['math01',['꼭짓점의 x좌표는 어떻게 구했어?']],['group:수요일 수학 모임',['오늘은 그래프 평행이동을 같이 풀어요.']]])
  Object.assign(friendState,{names:friends,current:()=>peer,select:name=>{peer=name},latest:name=>chats.get(name)?.at(-1)||'새 대화'})
  function chat(root,key){
    const group=key.startsWith('group:')
    if(!chats.has(key))chats.set(key,[])
    const messages=chats.get(key)
    root.innerHTML='<b>'+(group?esc(studyGroup.name):esc(key))+'</b><div class="panel"></div><label>체험 메시지<input placeholder="예시 문장만 입력하세요" maxlength="150"></label>'+button('send','보내기',true)+(group?button('share','자료 선택'):button('deletechat','대화 삭제'))
    const input=root.querySelector('input'),out=root.querySelector('.panel')
    function draw(){
      out.innerHTML=messages.map(m=>'<p>'+esc(m)+'</p>').join('')||'첫 메시지를 작성해 보세요.'
      root.querySelector('[data-tool=send]').disabled=!input.value.trim()
    }
    function send(){
      if(!input.value.trim())return
      messages.push(input.value.trim());input.value='';draw()
    }
    draw();input.oninput=draw
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send()}
    bind(root,{send});bindNav(root)
  }
  live.chat=root=>chat(root,peer)
  live.gchat=root=>chat(root,'group:'+studyGroup.name)
  live.deletechat=root=>{
    root.innerHTML=row(peer,button('clear','체험 대화 삭제'),button('chat','취소'))
    bind(root,{clear:()=>{chats.delete(peer);show('friends')}});bindNav(root)
  }
  live.share=root=>{
    root.innerHTML='<label>'+esc(studyGroup.name)+'에 공유할 자료<select><option>이차함수 연습 6문항</option><option>다항식 개념 교재</option></select></label>'+button('share','자료 공유 체험',true)
    bind(root,{share:()=>{const key='group:'+studyGroup.name;if(!chats.has(key))chats.set(key,[]);chats.get(key).push('공유 자료 · '+root.querySelector('select').value);show('gchat')}})
  }
  const checks={'PDF형 페이지 보기':true,'모바일 간편풀이':false,'새 알림 표시':true}
  live.settings=root=>{
    root.innerHTML=Object.keys(checks).map(label=>'<label><input type="checkbox" '+(checks[label]?'checked':'')+'> '+label+'</label>').join('')+'<output role="status"></output>'
    root.querySelectorAll('input').forEach((e,i)=>e.onchange=()=>{
      const label=Object.keys(checks)[i];checks[label]=e.checked
      root.querySelector('output').textContent=label+(e.checked?' 켜짐':' 꺼짐')+' · 체험 중에만 유지'
    })
  }
  live.history=root=>{
    const results=['18:20 · 이차함수 · 오답','18:12 · 다항식 · 정답','18:05 · 유리식 · 정답']
    const render=filter=>{
      root.innerHTML=row(...['전체','정답','오답'].map(x=>button(x,x,x===filter)))+results.filter(x=>filter==='전체'||x.endsWith(filter)).map(x=>'<p>'+x+'</p>').join('')
      root.querySelectorAll('button').forEach(b=>b.onclick=()=>render(b.dataset.tool))
    }
    render('전체')
  }
})()
