;(()=>{
  // All attempts and scores are local examples, scoped to this view of the map.
  function ui(root,html){
    root.innerHTML=html
    const button=(title,fn,primary=false,disabled=false,target=root)=>{
      const b=document.createElement('button')
      b.type='button';b.textContent=title;b.disabled=disabled
      if(primary)b.className='primary'
      b.onclick=fn;target.append(b)
      return b
    }
    return button
  }
  const panel=v=>'<div class="panel" role="status">'+v+'</div>'
  const move=k=>()=>show(k)
  const qs=[
    ['y = (x − 2)² + 1의 꼭짓점의 x좌표는?',2,'제곱 안의 x − 2가 0인 지점을 찾아요.'],
    ['f(x) = x² + 3일 때 f(−2)는?',7,'(−2)² + 3 = 7'],
    ['−1 ≤ x ≤ 4에서 (x − 3)² + 4의 최솟값은?',4,'구간 안의 x = 3에서 제곱항이 0이에요.'],
    ['0 ≤ x ≤ 2에서 (x − 5)² + 1의 최솟값은?',10,'축과 가장 가까운 x = 2를 대입하면 9 + 1이에요.'],
    ['3 ≤ x ≤ 6에서 (x + 1)² − 2의 최솟값은?',14,'가장 왼쪽 x = 3에서 16 − 2 = 14예요.'],
    ['0 ≤ x ≤ 5에서 (x − 1)²의 최댓값은?',16,'축에서 가장 먼 x = 5에서 4² = 16이에요.']
  ]
  let stage=0,step=0,points=0,selected,lastAnswer,lastPass,lastFail
  const clearStage=()=>{step=points=0;selected=undefined}
  const stageName=()=>stage?'응용 도전':'기본 확인'
  studyStatus.assessment=()=>({lastAnswer,lastPass,lastFail,selected})
  studyStatus.stage=()=>stage
  const askReset=root=>{
    const confirm=ui(root,panel('두 단계의 답안과 진행 기록을 지울까요?'))
    confirm('취소',move('labstage'))
    confirm('초기화',()=>{
      stage=0;clearStage()
      lastAnswer=lastPass=lastFail=undefined
      show('labstage')
    })
  }
  live.unit=live.labstage=(root,s)=>{
    const add=ui(root,'<strong>이차함수 · 체험 진도 '+stage*50+'%</strong><progress value="'+stage+'" max="2"></progress>'+
      ['기본 확인 · 3문제 중 2개 이상','응용 도전 · 3문제 모두'].map((t,i)=>panel((stage>i?'✓ 통과':stage===i?'현재 단계':'잠김')+'<br>'+t)).join(''))
    if(s?.k==='unit')add('코스 분석',move('analysis'))
    if(stage===2)add('완료 기록 보기',move('labcomplete'),true)
    else add(stageName()+(step||selected!==undefined?' 이어 풀기':' 시작'),move('labquestion'),true)
    add('선수 개념 진단',move('diag'))
    if(stage||step||selected!==undefined)add('체험 기록 초기화',()=>askReset(root))
  }
  live.labquestion=root=>{
    if(stage===2)return live.unit(root)
    root.dataset.sheet="lab-"+stage+"-"+step
    const [question,key,why]=qs[stage*3+step]
    const add=ui(root,'<small>'+(stage?'응용 도전':'기본 확인')+' · '+(step+1)+'/3</small>'+panel(question))
    const buttons=[0,1,2,3,4].map(i=>{
      const value=key+i-[1,3,0,4,2,1][stage*3+step]
      const b=add(String(value),()=>{
        selected=value
        buttons.forEach(x=>{x.setAttribute('aria-pressed',String(x===b));x.style.background=x===b?'#1f50ed':'';x.style.color=x===b?'white':''})
        send.disabled=false
      })
      b.setAttribute('aria-pressed',String(value===selected))
      b.style.width='19%';b.style.padding='4px';return b
    })
    const send=add('선택한 답 제출',()=>{
      send.disabled=true
      const ok=selected===key
      lastAnswer={name:stageName(),question,key,why,ok,selected,index:step+1}
      selected=undefined
      if(ok)points++
      const last=step===2
      const pass=points>=(stage?3:2)
      const next=ui(root,panel('<b>'+(ok?'정답이에요':'다시 확인해요')+'</b><br>'+why)+(last?'<p>'+points+'/3 정답 · '+(pass?'단계 통과':'보충 후 재도전')+'</p>':''))
      if(!last){step++;next('다음 문항',move('labquestion'),true)}
      else{
        const result={name:stageName(),points}
        if(pass){lastPass=result;stage++}
        else lastFail=result
        clearStage()
        next(pass?'진도 확인':'다시 도전',move('labstage'),true)
        if(!pass)next('약점 진단',move('diag'))
      }
    },true,selected===undefined)
  }
  live.labcomplete=root=>{
    const add=ui(root,panel(stage===2?'두 단계 통과 · 진도 100%':'완료 예시 · 기본 확인과 응용 도전 모두 통과'))
    if(stage===2)add('다시 체험하기',()=>askReset(root),true)
    else add('내 진도 확인',move('labstage'),true)
  }
  const skills=[
    ['제곱의 의미',n=>'('+('−'+n)+')²의 값은?',n=>n*n,'음수끼리 곱하면 양수예요.'],
    ['함숫값 대입',n=>'f(x) = x² + 3일 때 f(−'+n+')은?',n=>n*n+3,'괄호 안의 수를 먼저 제곱하고 3을 더하세요.'],
    ['꼭짓점의 위치',n=>'y = (x − '+n+')² + 2의 꼭짓점의 x좌표는?',n=>n,'제곱항이 0이 되는 x를 찾아요.']
  ]
  let skill=0,streak=0,turn=0
  studyStatus.diagnostic=()=>({skill,streak,turn})
  live.diag=(root)=>{
    function draw(message=''){
      if(skill===skills.length){
        const add=ui(root,panel(message+'<br>세 개념의 기초 확인을 마쳤어요.'))
        add('코스 평가',move('labstage'),true)
        add('다시 진단',()=>{skill=turn=streak=0;draw()})
        return
      }
      const [name,q,answer,tip]=skills[skill],n=2+turn%5
      root.dataset.sheet="diag-"+skill+"-"+turn
      const add=ui(root,'<small>진단 체험 · '+(skill+1)+'/3 · 연속 정답 '+streak+'/2</small>'+(message?panel(message):'')+'<h3>'+name+'</h3><label>'+q(n)+'<input type="number" inputmode="numeric" placeholder="숫자 답"></label>')
      const input=root.querySelector('input')
      const check=skip=>{
        if(!skip && input.value===''){input.setCustomValidity('숫자를 입력하거나 잘 모르겠어요를 선택하세요.');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}
        turn++
        if(skip||input.valueAsNumber!==answer(n)){
          streak=0
          draw('보충할 개념 · '+name+'<br>'+tip+' 이전 답은 '+answer(n)+'이에요.')
        } else {
          if(++streak===2){skill++;streak=0}
          draw('정답이에요. '+(streak?'다른 수로 한 번 더 확인해요.':name+' 확인 완료'))
        }
      }
      add('답 확인',()=>check(false),true)
      add('잘 모르겠어요',()=>check(true))
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();check(false)}}
    }
    draw()
  }
  let at=0,answers={},finished=false,started=0
  const start=()=>{at=0;answers={};finished=false;started=Date.now();show('levelsolve')}
  const count=()=>Object.keys(answers).length
  const levelQ=i=>{
    const n=i+2
    if(i<5)return ['3 − (−'+n+') = ?',3+n]
    if(i<15)return ['f(x) = x² + 3일 때 f(−'+n+')은?',n*n+3]
    if(i<22)return ['0 ≤ x ≤ 2에서 (x − '+n+')² + 1의 최솟값은?',(n-2)**2+1]
    return ['0 ≤ x ≤ '+n+'에서 (x − 2)²의 최댓값은?',(n-2)**2]
  }
  const expired=()=>started&&Date.now()-started>=1800000
  live.level=root=>{
    const add=ui(root,panel('예시 25문항 · 30분 · 제출 전에 답 변경 가능')+
      (started?panel('응답 '+count()+'/25 · '+(finished||expired()?'시험 종료':'시험 중 · 이동해도 시간이 흘러요.')):''))
    if(finished||expired())add('진단 결과 보기',move('levelresult'),true)
    else if(started)add('진단 이어서 풀기',move('levelsolve'),true)
    else add('진단 시험 시작',start,true)
  }
  live.levelsolve=root=>{
    if(finished||expired())return live.levelresult(root)
    if(!started&&root.closest('dialog'))started=Date.now()
    root.dataset.sheet="level-"+at
    const [prompt,key]=levelQ(at)
    const add=ui(root,'<div class="flex"><strong>'+(at+1)+'번 / 25</strong><time></time></div>'+panel(prompt)+'<p>응답 '+count()+'개 · 빈 답 '+(25-count())+'개</p>')
    const timer=root.querySelector('time')
    function tick(){
      if(!timer.isConnected||finished||!root.closest('dialog')?.open)return
      const left=Math.max(0,1800-Math.floor((Date.now()-started)/1000))
      timer.textContent='남은 시간 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
      if(!left){finished=true;show('levelresult');return}
      setTimeout(tick,1000)
    }
    queueMicrotask(tick)
    for(let j=0;j<5;j++){
      const v=key+j-(at*3+1)%5
      const b=add((answers[at]===v?'✓ ':'')+v,()=>{
        if(expired())return show('levelresult')
        if(answers[at]===v)delete answers[at];else answers[at]=v
        live.levelsolve(root)
      })
      b.setAttribute('aria-pressed',String(answers[at]===v))
    }
    add('다음 문제',()=>{at++;live.levelsolve(root)},true,at===24)
    add('이전',()=>{at--;live.levelsolve(root)},false,at===0)
    add('문항 이동',move('levelgrid'))
    add('전체 제출',move('levelconfirm'))
  }
  live.levelgrid=root=>{
    if(finished||expired())return live.levelresult(root)
    const add=ui(root,panel('✓ 응답 '+count()+'개 · 빈 답 '+(25-count())+'개'))
    for(let i=0;i<25;i++){
      const b=add((i in answers?'✓ ':'')+(i+1),()=>{at=i;show('levelsolve')})
      b.style.width='19%';b.style.padding='2px'
    }
  }
  live.levelconfirm=root=>{
    if(finished||expired())return live.levelresult(root)
    const add=ui(root,panel('빈 답 '+(25-count())+'개는 오답 처리돼요. 제출할까요?'))
    if(count()<25)add('첫 미응답으로',()=>{at=Array.from({length:25},(_,i)=>i).find(i=>!(i in answers));show('levelsolve')})
    add('계속 풀기',move('levelsolve'))
    add('일괄 채점',()=>{finished=true;show('levelresult')},true)
  }
  live.levelresult=root=>{
    if(expired())finished=true
    const score=Object.keys(answers).filter(i=>answers[i]===levelQ(Number(i))[1]).length
    const add=ui(root,panel(finished?'체험 정답 '+score+'/25 · '+(score*4)+'%':'시험을 제출하면 체험 정답 수를 확인할 수 있어요.'))
    if(!finished)add('진단 시험 열기',move('levelsolve'),true)
    else add('다시 체험하기',()=>{
      const ask=ui(root,panel('이전 답안을 지우고 새 진단을 시작할까요?'))
      ask('취소',move('levelresult'));ask('새 진단 시작',start)
    },true)
  }
})()
