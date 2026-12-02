/* Domů: co dnes domácnost potřebuje – dnešní den v kalendáři, kam nakoupit a otevřené úkoly. */
import {esc,key,kc} from '../util.js';
import {S,who} from '../store.js';
import {allEvents,best} from '../model.js';
import {on,go} from '../ui.js';
import {V} from './calendar.js';
import {taskRow} from './tasks.js';
import {ic} from '../icons.js';

const plural=(n,a,b,c)=>n+' '+(n===1?a:n>1&&n<5?b:c);

function today(){
  const now=new Date(),k=key(now),sort=(a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||''));
  const AE=allEvents(S),ev=AE.filter(e=>e.d===k).sort(sort),nx=AE.filter(e=>e.d>k).sort(sort)[0];
  const wd=now.toLocaleDateString('cs-CZ',{weekday:'long'}),dm=now.toLocaleDateString('cs-CZ',{day:'numeric',month:'long'});
  const list=ev.length?`<span class="tev">${ev.map(e=>`<span class="li">${e.t?`<span class="tm">${e.t}</span>`:''}<span>${esc(e.n)}</span><span class="who">${esc(who(e.w))}</span></span>`).join('')}</span>`
    :`<span class="none">Dnes nic v kalendáři${nx?` · příště ${esc(nx.n)} (${new Date(nx.d+'T12:00').toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric'})})`:''}</span>`;
  return `<button class="hero" data-a="goday"><span class="wd">${wd}</span><strong>${dm}</strong>${list}</button>`;
}

function shop(){
  const open=S.items.filter(i=>!i.done);
  if(!open.length)return `<section class="card digest"><h2>Nákup</h2><p class="sum">Nic nechybí.</p><p><button class="ghost" data-a="tab" data-t="shop">${ic('plus')}Přidat na seznam</button></p></section>`;
  const g={};open.forEach(it=>{const b=best(it,S.stores),k=b?b.id:'none';(g[k]=g[k]||{n:0,tot:0,names:[]});g[k].n++;g[k].tot+=b?b.pr*it.q:0;g[k].names.push(it.n)});
  const ks=Object.keys(g).sort((a,b)=>(a==='none')-(b==='none')||g[b].n-g[a].n);
  const rows=ks.map(k=>{const st=S.stores.find(s=>s.id===k),x=g[k];
    return `<button class="drow" data-a="tab" data-t="shop"><span class="t"><strong>${st?esc(st.n):'Bez ceny'}</strong><small>${esc(x.names.slice(0,3).join(', '))}${x.names.length>3?' a další':''}</small></span><span class="pr">${plural(x.n,'položka','položky','položek')}${x.tot?'<br>'+kc(x.tot):''}</span></button>`}).join('');
  return `<section class="card digest"><h2>Kam nakoupit <small>${plural(open.length,'položka','položky','položek')}</small></h2>${rows}</section>`;
}

function tasks(){
  const open=S.tasks.filter(t=>!t.done);
  if(!open.length)return `<section class="card digest"><h2>Úkoly</h2><p class="sum">Vše hotovo.</p><p><button class="ghost" data-a="tab" data-t="tasks">${ic('plus')}Nový úkol</button></p></section>`;
  const more=open.length-5;
  return `<section class="card digest"><h2>Úkoly <small>${plural(open.length,'otevřený','otevřené','otevřených')}</small></h2>${open.slice(0,5).map(taskRow).join('')}${more>0?`<p><button class="ghost" data-a="tab" data-t="tasks">Další ${more}</button></p>`:''}</section>`;
}

const view=()=>`${today()}<div class="cards">${shop()}${tasks()}</div>`;
on('goday',()=>{const d=new Date();Object.assign(V,{y:d.getFullYear(),m:d.getMonth(),sel:key(d)});go('cal')});

export default {id:'home',label:'Domů',icon:'home',view};
