/* Kalendář: měsíční mřížka, události vybraného dne, přidávání a mazání, přejetí prstem mění měsíc. */
import {esc,uid,key,p2,MON} from '../util.js';
import {S,save,who} from '../store.js';
import {gcid} from '../google.js';
import {allEvents} from '../model.js';
import {on,onSubmit,render} from '../ui.js';

/* zobrazený měsíc a vybraný den */
export const V={y:new Date().getFullYear(),m:new Date().getMonth(),sel:key(new Date())};

function view(){
  const AE=allEvents(S);
  const off=(new Date(V.y,V.m,1).getDay()+6)%7,n=new Date(V.y,V.m+1,0).getDate(),today=key(new Date());
  let c=['Po','Út','St','Čt','Pá','So','Ne'].map(d=>`<div class="h">${d}</div>`).join('')+'<i></i>'.repeat(off);
  for(let d=1;d<=n;d++){
    const k=V.y+'-'+p2(V.m+1)+'-'+p2(d),ev=AE.filter(e=>e.d===k);
    const al=new Date(k+'T12:00').toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'})+(ev.length?', událostí: '+ev.length:'');
    c+=`<button class="day${k===V.sel?' sel':''}${k===today?' today':''}" data-a="sel" data-k="${k}" aria-label="${al}" aria-pressed="${k===V.sel}"${k===today?' aria-current="date"':''}>${d}<span aria-hidden="true">${ev.slice(0,3).map(e=>`<b class="w-${e.w}"></b>`).join('')}</span></button>`;
  }
  const evs=AE.filter(e=>e.d===V.sel).sort((a,b)=>(a.t||'').localeCompare(b.t||''));
  const lbl=new Date(V.sel+'T12:00').toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'});
  return `<div class="mh"><button class="ghost" data-a="mon" data-d="-1">Předchozí</button><strong>${MON[V.m]} ${V.y}</strong><button class="ghost" data-a="mon" data-d="1">Další</button></div>
  <div class="cal">${c}</div>
  ${gcid()?`<p><button class="ghost" data-a="gsync">Načíst Google kalendář</button></p>`:''}
  <h2>${lbl}</h2>
  <form class="add" id="fe" style="flex-wrap:wrap"><input id="et" placeholder="Událost" required><input id="etm" type="time" aria-label="Čas"><select id="ew"><option value="ab">${esc(who('ab'))}</option><option value="a">${esc(S.names.a)}</option><option value="b">${esc(S.names.b)}</option></select><button class="btn">Přidat</button></form>
  ${evs.length?evs.map(e=>`<div class="card row" style="border-top:1px solid var(--line)"><span class="tag w-${e.w}">${esc(who(e.w))}</span><span class="t">${e.t?e.t+' · ':''}${esc(e.n)}</span>${e.g?'<small class="pr">Google</small>':'<button class="del" data-a="rme" data-i="'+e.id+'" aria-label="Smazat">✕</button>'}</div>`).join(''):'<p class="empty">V tento den nic není.</p>'}`;
}

on('sel',b=>{V.sel=b.dataset.k;render()});
on('mon',b=>{V.m+=+b.dataset.d;if(V.m<0){V.m=11;V.y--}if(V.m>11){V.m=0;V.y++}render()});
on('rme',(b,i)=>{S.events=S.events.filter(x=>x.id!==i);save()});
onSubmit('fe',f=>{S.events.push({id:uid(),d:V.sel,n:f.querySelector('#et').value.trim(),t:f.querySelector('#etm').value,w:f.querySelector('#ew').value});save()});

/* přejetím prstu doleva/doprava se v kalendáři mění měsíc */
let sx=null,sy=0;
document.addEventListener('touchstart',e=>{if(e.target.closest('.cal')){sx=e.touches[0].clientX;sy=e.touches[0].clientY}else sx=null},{passive:true});
document.addEventListener('touchend',e=>{
  if(sx===null)return;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;sx=null;
  if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy)){
    const b=document.querySelector('[data-a=mon][data-d="'+(dx<0?1:-1)+'"]');if(b)b.click();
  }
},{passive:true});

export default {id:'cal',label:'Kalendář',icon:'🗓️',view,tile:{o:3,h:'Kalendář',sm:c=>c.nxt?'Další: '+c.nxt:'Žádné další události'}};
