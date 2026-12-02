/* Domů: datum a dnešní události, dlaždice ostatních záložek, rychlé odkazy do obchodů. */
import {esc,href,key} from '../util.js';
import {S} from '../store.js';
import {allEvents} from '../model.js';
import {TABS,on,go} from '../ui.js';
import {V} from './calendar.js';

function view(){
  const now=new Date(),k=key(now),sort=(a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||''));
  const AE=allEvents(S),ev=AE.filter(e=>e.d===k).sort(sort),nx=AE.filter(e=>e.d>k).sort(sort)[0];
  const open=S.items.filter(i=>!i.done).length,tk=S.tasks.filter(t=>!t.done).length;
  const dl=now.toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'});
  const nxt=nx?esc(nx.n)+' ('+new Date(nx.d+'T12:00').toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric'})+')':'';
  const ctx={open,tk,nxt};
  const tile=x=>`<button class="tile" data-a="tab" data-t="${x.id}"><span class="ic">${x.icon}</span><span><strong>${x.tile.h}</strong><small>${x.tile.sm(ctx)}</small></span></button>`;
  return `<div class="tiles">
  <button class="tile big" data-a="goday"><span class="ic">📅</span><span><strong style="font-size:1.6rem">${dl}</strong><small>${ev.length?ev.map(e=>(e.t?e.t+' ':'')+esc(e.n)).join(' · '):'Dnes nic v kalendáři'}${!ev.length&&nxt?' · příště: '+nxt:''}</small></span></button>
  ${TABS.filter(t=>t.tile).sort((a,b)=>a.tile.o-b.tile.o).map(tile).join('')}
  </div>
  <h2>Rychle do obchodu</h2>
  <div class="tiles">${S.stores.map(s=>`<a class="tile sm" href="${href(s.u)}" target="_blank" rel="noopener"><strong>${esc(s.n)}</strong></a>`).join('')}</div>`;
}
on('goday',()=>{const d=new Date();Object.assign(V,{y:d.getFullYear(),m:d.getMonth(),sel:key(d)});go('cal')});

export default {id:'home',label:'Domů',icon:'🏠',view};
