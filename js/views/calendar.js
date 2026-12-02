/* Kalendář: měsíční mřížka s legendou osob, události vybraného dne, přidání a úprava v dialogu,
   přejetí prstem nebo šipky ←/→ mění měsíc. */
import {esc,uid,key,p2,MON} from '../util.js';
import {S,save,who} from '../store.js';
import {gcid} from '../google.js';
import {allEvents} from '../model.js';
import {on,onSubmit,render,openDlg,removeUndo,whoOpts,ui} from '../ui.js';
import {ic} from '../icons.js';

/* zobrazený měsíc a vybraný den */
export const V={y:new Date().getFullYear(),m:new Date().getMonth(),sel:key(new Date())};

const fmtDay=k=>new Date(k+'T12:00').toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'});

export const eventRow=e=>`<div class="row ev"><span class="tm">${e.t||'celý den'}</span><span class="t">${esc(e.n)}</span><span class="tag w-${e.w}">${esc(who(e.w))}</span>${e.g?'<small class="src">Google</small>':`<button class="edit icon" data-a="eedit" data-i="${e.id}" aria-label="Upravit: ${esc(e.n)}">${ic('pen')}</button>`}</div>`;

function view(){
  const AE=allEvents(S);
  const off=(new Date(V.y,V.m,1).getDay()+6)%7,n=new Date(V.y,V.m+1,0).getDate(),today=key(new Date());
  let c=['Po','Út','St','Čt','Pá','So','Ne'].map(d=>`<div class="h" aria-hidden="true">${d}</div>`).join('')+'<i></i>'.repeat(off);
  for(let d=1;d<=n;d++){
    const k=V.y+'-'+p2(V.m+1)+'-'+p2(d),ev=AE.filter(e=>e.d===k);
    const ws=[...new Set(ev.map(e=>who(e.w)))];
    const al=fmtDay(k)+(ev.length?', událostí: '+ev.length+' ('+ws.join(', ')+')':'');
    c+=`<button class="day${k===V.sel?' sel':''}${k===today?' today':''}" data-a="sel" data-k="${k}" aria-label="${esc(al)}" aria-pressed="${k===V.sel}"${k===today?' aria-current="date"':''}>${d}<span aria-hidden="true">${ev.slice(0,3).map(e=>`<b class="w-${e.w}"></b>`).join('')}</span></button>`;
  }
  const evs=AE.filter(e=>e.d===V.sel).sort((a,b)=>(a.t||'').localeCompare(b.t||''));
  return `<div class="mh"><button class="ghost icon" data-a="mon" data-d="-1" aria-label="Předchozí měsíc">${ic('left')}</button><strong>${MON[V.m]} ${V.y}</strong><button class="ghost icon" data-a="mon" data-d="1" aria-label="Další měsíc">${ic('right')}</button></div>
  <div class="cal">${c}</div>
  <p class="legend"><span><b class="w-a"></b>${esc(S.names.a)}</span><span><b class="w-b"></b>${esc(S.names.b)}</span><span><b class="w-ab"></b>oba</span>${gcid()?`<button class="ghost" data-a="gsync">Načíst Google kalendář</button>`:''}</p>
  <h2>${fmtDay(V.sel)}</h2>
  <form class="add" id="fe"><input id="et" class="main" placeholder="Nová událost" aria-label="Nová událost" required autocomplete="off" enterkeyhint="done">
  <div class="opts"><label class="mini">Čas<input id="etm" type="time"></label><label class="mini">Kdo<select id="ew">${whoOpts('ab',who)}</select></label></div>
  <button class="btn">Přidat</button></form>
  ${evs.length?`<section class="card">${evs.map(eventRow).join('')}</section>`:'<p class="empty">V tento den nic není.</p>'}`;
}

function month(d){V.m+=d;if(V.m<0){V.m=11;V.y--}if(V.m>11){V.m=0;V.y++}render()}
on('sel',b=>{V.sel=b.dataset.k;render()});
on('mon',b=>month(+b.dataset.d));
onSubmit('fe',f=>{S.events.push({id:uid(),d:V.sel,n:f.querySelector('#et').value.trim(),t:f.querySelector('#etm').value,w:f.querySelector('#ew').value});save();document.querySelector('#et')?.focus()});
on('eedit',(b,i)=>{
  const e=S.events.find(x=>x.id===i);if(!e)return;
  openDlg(`<h2 tabindex="-1" autofocus>Upravit událost</h2>
<label class="f">Událost<input name="n" required value="${esc(e.n)}" autocomplete="off"></label>
<div class="two"><label class="f">Den<input name="d" type="date" required value="${esc(e.d)}"></label><label class="f">Čas<input name="t" type="time" value="${esc(e.t||'')}"></label></div>
<label class="f">Kdo<select name="w">${whoOpts(e.w,who)}</select></label>
<div class="acts"><button class="danger" value="del" formnovalidate>Smazat</button><span class="sp"></span><button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>`,
  (rv,F)=>{
    const e=S.events.find(x=>x.id===i);if(!e)return;
    if(rv==='del')return removeUndo('events',[i],'Smazáno: '+e.n);
    if(rv!=='ok')return;
    e.n=String(F.get('n')||'').trim()||e.n;e.d=F.get('d')||e.d;e.t=F.get('t')||'';e.w=F.get('w')||e.w;save();
  });
});

/* šipky ←/→ mění měsíc (mimo textová pole a dialogy) */
document.addEventListener('keydown',e=>{
  if(ui.tab!=='cal'||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
  if(e.target.closest&&e.target.closest('input,textarea,select'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();month(e.key==='ArrowLeft'?-1:1)}
});

/* přejetím prstu doleva/doprava se v kalendáři mění měsíc */
let sx=null,sy=0;
document.addEventListener('touchstart',e=>{if(e.target.closest('.cal')){sx=e.touches[0].clientX;sy=e.touches[0].clientY}else sx=null},{passive:true});
document.addEventListener('touchend',e=>{
  if(sx===null)return;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;sx=null;
  if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))month(dx<0?1:-1);
},{passive:true});

export default {id:'cal',label:'Kalendář',icon:'cal',view};
