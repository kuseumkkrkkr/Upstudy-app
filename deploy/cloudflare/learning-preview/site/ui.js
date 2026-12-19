const $=x=>document.getElementById(x);
const api='/learning-preview/api/';
let active=null, position=0, visited=new Set(), pending=false;
const key='aiflow-learning-preview-v1:';
async function get(url,opts) {
  const r=await fetch(api+url,opts);
  const data=await r.json();
  if(!r.ok)throw Error(data.detail||'학습 서버에 연결할 수 없습니다.');
  return data;
}
const el=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e;};
const notice=message=>$('notice').textContent=message;
function navigation() {
  $('progress').max=active.problems.length;
  $('progress').value=visited.size;
  $('progress-label').textContent='완료 '+visited.size+' / '+active.problems.length;
  $('steps').replaceChildren(...active.problems.map((p,i)=>{
    const b=el('button','문제 '+(i+1)+(visited.has(p.id)?' · 완료':''));
    b.type='button';
    if(i===position)b.setAttribute('aria-current','step');
    b.onclick=()=>{if(!pending)show(i,true);};
    return b;
  }));
}
function show(i,focus=false){
  position=i;
  const p=active.problems[i];
  $('unit').textContent=p.unit;
  $('prompt').textContent=p.prompt;
  $('formula').textContent=p.formula;
  $('answer').value='';
  $('result').textContent='';
  $('next').hidden=true;
  navigation();
  if(focus)$('prompt').focus();
}
async function open(id){
  try{
    active=await get('courses/'+encodeURIComponent(id));
    if(!active.problems.length)throw Error('이 코스에는 문제가 없습니다.');
    try{
      const cached=JSON.parse(localStorage.getItem(key+active.id)||'[]');
      const possible=new Set(active.problems.map(p=>p.id));
      visited=new Set(Array.isArray(cached)?cached.filter(id=>possible.has(id)):[]);
    }catch{visited=new Set();}
    $('topic').textContent=active.title;
    $('catalog').hidden=true;
    $('lesson').hidden=false;
    notice('');
    const first=active.problems.findIndex(p=>!visited.has(p.id));
    show(Math.max(first,0));
    $('topic').focus();
  }catch(e){notice(e.message);}
}
$('back').onclick=()=>{if(pending)return;$('lesson').hidden=true;$('catalog').hidden=false;$('catalog').querySelector('button')?.focus();};
$('next').onclick=()=>{if(!pending && position+1<active.problems.length)show(position+1,true);};
$('check').onsubmit=async(e)=>{
  e.preventDefault();if(pending)return;pending=true;
  const p=active.problems[position], raw=$('answer').value.trim().replace('−','-');
  if(!/^[+-]?[0-9]+$/.test(raw)){
    $('result').textContent='정수로 답을 입력해 주세요.';pending=false;return;
  }
  $('grade').disabled=true;
  try{
    const result=await get('problems/'+encodeURIComponent(p.id)+'/grade',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({answer:Number(raw)})
    });
    if(result.correct){
      visited.add(p.id);
      try{localStorage.setItem(key+active.id,JSON.stringify([...visited]));}catch{}
      $('result').textContent='정답입니다. '+result.explanation+
        (visited.size===active.problems.length?' 코스를 완료했습니다.':'');
      navigation();$('next').hidden=position+1===active.problems.length;
    }else{
      $('result').textContent='아직 정답이 아니에요. 다시 풀어 보세요.';
      $('next').hidden=true;
    }
  }catch(e){$('result').textContent=e.message;}
  finally{pending=false;$('grade').disabled=false;}
};
try{
  const data=await get('courses');
  notice(data.courses.length?'':'공개된 코스가 없습니다.');
  for(const c of data.courses){
    const tile=el('div','');tile.className='tile';
    const button=el('button','코스 열기');button.type='button';button.onclick=()=>open(c.id);
    tile.append(el('h2',c.title),el('p',c.summary),button);$('catalog').append(tile);
  }
}catch(e){notice(e.message);}
