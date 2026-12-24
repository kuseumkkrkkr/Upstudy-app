// Keep chats separate per exercise and authenticated session, in memory only.
const tutorRooms = new Map();
function attachTutor(key, question, hint) {
  const tools = $('workspaceTools');
  tools.insertAdjacentHTML('beforeend',
    '<button type="button" id="askTutor" aria-haspopup="dialog" aria-label="AI 채팅 열기">AI 채팅</button>');
  const open = $('askTutor');
  const dialog = document.createElement('dialog');
  dialog.id = 'deskTutor';
  dialog.setAttribute('aria-labelledby','deskTutorTitle');
  dialog.innerHTML = `
    <div class="tutorHead"><strong id="deskTutorTitle">AI 튜터</strong>
      <button type="button" aria-label="채팅 닫고 풀이로 돌아가기" autofocus>닫기</button></div>
    <details><summary>현재 문제</summary><p></p></details>
    <div role="log" aria-live="polite" aria-label="문제별 대화"></div>
    <div class="tutorInput">
      <small></small><div class="adcredit" aria-live="polite"></div>
      <div class="composer"><textarea rows="2" aria-label="수학 질문" maxlength="250" placeholder="어디에서 막혔나요?" required></textarea>
      <button type="button" class="primary">전송</button></div>
    </div>`;
  document.body.append(dialog);
  const log=dialog.querySelector('[role=log]'), form=dialog.querySelector('.composer');
  const field=form.querySelector('textarea'), send=form.querySelector('button');
  const info=dialog.querySelector('small');
  dialog.querySelector('details p').textContent=question;
  dialog.querySelector('.tutorHead button').onclick=()=>dialog.close();
  dialog.onclick=e=>{ if(e.target===dialog) dialog.close(); };
  const room = tutorRooms.get(key) || {draft:'', turns:[], busy:false};
  tutorRooms.set(key,room);
  if(tutorRooms.size>48) tutorRooms.delete(tutorRooms.keys().next().value);
  const allowed = () => learner && session && session===secret();
  function line(text,kind){
    const p=document.createElement('p');
    p.className=kind;
    p.textContent=text;
    log.append(p);
  }
  function draw(){
    log.replaceChildren();
    if(allowed()) {
      if(hint) line('첫 힌트 · '+hint,'tip');
      for(const [text,kind] of room.turns) line(text,kind);
      if(room.busy) line('답변을 준비하고 있어요. 닫아도 이 문제에서 다시 볼 수 있어요.','tip');
      info.textContent='질문과 문제만 Modal로 보내요. 필기는 전송하지 않아요. 답은 검산해 주세요.';
      field.value=room.draft;
      field.disabled=send.disabled=room.busy;
      send.textContent=room.busy?'대기 중':'전송';
    } else {
      field.value='';
      field.disabled=send.disabled=true;
      if(hint) line(hint,'tip');
      info.textContent='학생 계정으로 로그인하면 질문할 수 있어요.';
    }
    log.scrollTop=log.scrollHeight;
  }
  room.draw=draw;
  const credit=dialog.querySelector('.adcredit');
  async function refresh(){
    if(!allowed())return;
    try{
      const q=await api('/ai/quota');
      if(!dialog.open || !Number.isInteger(q.remaining))return;
      credit.textContent=q.shared_full?'공용 한도 소진 · 자정 갱신':('오늘 AI '+q.remaining+'회 남음 · 자정 갱신 ');
      if(q.can_watch || q.pending){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=q.pending?'시청 내역 확인':'광고 보고 1회 추가';
        button.onclick=async()=>{
          button.disabled=true;
          try{
            if(q.pending)return;
            const offer=await api('/ai/rewards/offer',{});
            if(dialog.open && await window.aiFlowReward(offer.api_key,offer.ticket)){
              credit.textContent='시청 내역을 확인 중이에요.';
              await new Promise(resolve=>setTimeout(resolve,1500));
            }
          }catch{line('지금은 광고를 열 수 없어요.','warn');}
          finally{button.disabled=false;await refresh();}
        };
        credit.append(button);
      }
    }catch{credit.replaceChildren();}
  }
  open.onclick=()=>{ dialog.showModal();draw();refresh(); };
  field.oninput=()=>{room.draft=field.value;};
  field.onkeydown=event=>{
    if(event.key==='Enter' && !event.shiftKey && !event.isComposing){event.preventDefault();send.click();}
  };
  send.onclick=async event=>{
    event.preventDefault();
    event.stopPropagation();
    const text=field.value.trim();
    if(!allowed() || room.busy || !text) return;
    room.turns.push([text,'mine']);
    room.draft='';
    room.busy=true;
    draw();
    try {
      const reply=await api('/serverchat/message',{user_message:text,quest_title:question.slice(0,300)});
      if(!reply.assistant_message) throw Error('답변을 받지 못했어요.');
      room.turns.push([reply.assistant_message.replace(/\*\*([^*]+)\*\*/g,'$1'),'reply']);
    } catch(err) {
      room.turns.push([err instanceof TypeError?'연결을 확인하고 다시 시도해 주세요.':err.message,'warn']);
      room.draft=text;
    } finally {
      room.busy=false;
      room.turns=room.turns.slice(-20);
      room.draw?.();
      if(dialog.open)refresh();
    }
  };
  return ()=>{if(room.draw===draw)room.draw=null;dialog.remove();};
}
