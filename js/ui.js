/* Vykreslování a události.
   Záložky (TABS) a dlaždice (TILES) registruje main.js, akce tlačítek si každý pohled
   registruje sám přes on('nazev', fn) – tlačítko pak má atribut data-a="nazev" (a případně data-i s ID). */
import {$} from './util.js';
import {hooks} from './store.js';

export const TABS=[];   /* {id, label, icon, view(), tile?:{o (pořadí na úvodní stránce), h, sm(ctx)}} */
export const ui={tab:'home'};
const ACTIONS={},SUBMITS={};
export const on=(a,fn)=>{ACTIONS[a]=fn};
export const onSubmit=(id,fn)=>{SUBMITS[id]=fn};

export function render(){
  $('#nav').innerHTML=TABS.map(t=>`<button data-a="tab" data-t="${t.id}" class="${t.id===ui.tab?'on':''}"${t.id===ui.tab?' aria-current="page"':''}><span class="ni" aria-hidden="true">${t.icon}</span><span>${t.label}</span></button>`).join('');
  $('#main').innerHTML=(TABS.find(t=>t.id===ui.tab)||TABS[0]).view();
}
hooks.render=render;
export function go(t){ui.tab=t;render();scrollTo(0,0)}
on('tab',b=>go(b.dataset.t));

export function status(t){$('#st').textContent=t}
let tt;
export function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200)}
/* nepřekreslovat, když uživatel zrovna píše nebo má otevřený dialog */
export const busyUI=()=>document.querySelector('#main input:focus,#main select:focus,#main textarea:focus,dialog[open]');

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  const f=ACTIONS[b.dataset.a];if(f)f(b,b.dataset.i,e);
});
document.addEventListener('submit',e=>{
  const f=SUBMITS[e.target.id];if(!f)return;
  e.preventDefault();f(e.target);
});
