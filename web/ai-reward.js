// The ad frame never receives a session token. Browser messages can only
// dismiss the player and request a refresh of the server-owned balance.
(() => {
  let active = false;
  window.aiFlowReward = (key, ticket) => new Promise(resolve => {
    if (active || !/^[\w.-]{8,120}$/.test(key) || !/^[a-f0-9]{32}$/.test(ticket)) return resolve(false);
    active = true;
    const dialog = document.createElement('dialog');
    dialog.style.cssText = 'width:min(620px,90vw);padding:16px;border:0;border-radius:12px;background:white;color:#121722;font:16px/1.6 system-ui;box-sizing:border-box';
    dialog.innerHTML = '<strong>광고 보고 AI 1회 추가</strong><p>끝까지 시청하면 오늘 자정까지 쓸 수 있어요. 하루 최대 2회예요. 시청을 선택하면 AppLixir에 접속 정보와 일회용 번호가 전달돼요.</p><button type="button">취소</button> <button type="button">광고 보기</button>';
    const [cancel, play] = dialog.querySelectorAll('button');
    for (const b of [cancel,play]) b.style.cssText='min-height:44px;padding:0 16px;border:0;border-radius:8px;font:inherit;cursor:pointer';
    play.style.background='#204fe8';play.style.color='white';
    const frame = document.createElement('iframe');
    frame.title='선택형 보상 광고';
    frame.setAttribute('sandbox','allow-scripts allow-presentation');
    frame.referrerPolicy='no-referrer';
    frame.style.cssText='border:none;width:100%;height:min(55vh,360px);display:block';
    let timer, ended=false;
    function finish(ok){
      if(ended)return;
      ended=true;
      clearTimeout(timer);
      window.removeEventListener('message',receive);
      dialog.close();dialog.remove();active=false;resolve(ok);
    }
    function receive(e){
      if(!frame.isConnected || e.source!==frame.contentWindow || e.origin!=='null' || e.data?.ticket!==ticket)return;
      if(e.data.type==='complete')finish(true);
      else if(e.data.type==='error'){
        frame.remove();dialog.querySelector('p').textContent='지금 볼 수 있는 광고가 없어요. 잠시 후 다시 시도해 주세요.';
      } else if (['skipped','manuallyEnded','consentDeclined'].includes(e.data.type))finish(false);
    }
    window.addEventListener('message',receive);
    cancel.onclick=()=>finish(false);
    dialog.oncancel=()=>finish(false);
    play.onclick=()=>{
      play.remove();cancel.textContent='닫기';
      dialog.querySelector('p').textContent='시청 확인은 광고사 서버에서 처리해요.';
      frame.srcdoc=`<!doctype html><html lang="ko"><head><meta name="referrer" content="no-referrer"></head>
        <body style="margin:0"><div id="applixir-ad-container"></div>
        <script src="https://cdn.applixir.com/applixir.app.v6.1.0.js"><\/script>
        <script>
        const notify=type=>parent.postMessage({ticket:"${ticket}",type},'${location.origin}');
        try{initializeAndOpenPlayer({apiKey:"${key}",userId:"${ticket}",injectionElementId:"applixir-ad-container",
          adStatusCallbackFn:s=>notify(s.type==='allAdsCompleted'?'error':s.type),
          adErrorCallbackFn:()=>notify('error')});}catch(e){notify('error')}
        <\/script></body></html>`;
      cancel.before(frame);
    };
    timer=setTimeout(()=>finish(false),285000);
    document.body.append(dialog);dialog.showModal();
  });
})();
