// Each walkthrough is ephemeral. Never accept real credentials in this public gallery.
const live=Object.create(null),studyStatus={},trail=[]
function sampleView(s){
 const [guide,example]=s.context
 const off=s.group.includes('비활성')
 const role=s.role,teacher=role==='교사'
 const tabs=teacher?[['t_home','수업','home'],['t_bank','문항','mark'],['t_exam','제작','notes'],['t_groups','그룹','profile'],['t_home_menu','전체','all']]:[['home','오늘','home'],['learn','학습','learn'],['notes','노트','notes'],['all','전체','all']]
 const nav=role==='학부모'||/login|signup|auth|account|confirm|outside/.test(s.k)?'':'<nav class="tabnav">'+tabs.map(([k,t,g])=>'<button data-to="'+k+'" class="'+(s.k===k?'active':'')+'">'+icon(g)+'<span>'+t+'</span></button>').join('')+'</nav>'
 const primary=['home','learn','all','notes','t_home','login','t_login','p_dashboard'].includes(s.k)
 const hasLive=!!live[s.k]
 return '<section class="prototype"><div class="appTop"><strong>Σ　AIFlow</strong><small>'+role+'</small>'+(role==='학부모'?'':'<button aria-label="검색" data-to="'+(teacher?'t_find':'search')+'">'+icon('search')+'</button><button aria-label="프로필" data-to="'+(teacher?'t_profile':'profile')+'">'+icon('profile')+'</button>')+'</div><div class="inner">'+
   '<h2>'+esc(s.title)+'</h2>'+(primary?'':'<p class="guide">'+esc(guide)+'</p>')+
   (hasLive?'':'<div class="panel">'+esc(example)+'</div>')+
   (off?'<p class="hint">현재 서비스에서는 비활성 상태입니다. 설계 경로만 볼 수 있어요.</p>':'<div class="live"></div>')+
   '<div class="navlinks"></div></div>'+nav+'<small class="disclaim">체험용 · 새로고침하면 초기화됩니다. 실제 개인정보를 입력하지 마세요.</small></section>'
}
function populate(s,host=dialog){
 const view=host.querySelector('.prototype'),root=view.querySelector('.live'),links=view.querySelector('.navlinks')
 frameDesk(s,view)
 const items=edges(s)
 const custom=!!live[s.k],demo=!!demos[s.k]
 links.innerHTML=items.map(([text,k])=>'<button class="navrow" data-to="'+k+'">'+esc(text)+'</button>').join('')
 if(root){
   if(custom)live[s.k](root,s)
   else if(!demo)throw new Error('Missing prototype '+s.k)
   if(demo&&(!custom||['text','book'].includes(s.k)))root.insertAdjacentHTML('beforeend',demoButton(s.k))
 }
 if((custom||demo)&&items.length){
   const details=document.createElement('details')
   details.innerHTML='<summary>관련 화면 '+items.length+'개</summary>'
   links.before(details);details.append(links)
 }
 if(!items.length)links.innerHTML='<button data-to="'+({학생:'home',교사:'t_home',학부모:'p_login'}[s.role])+'">시작 화면으로</button>'
}
