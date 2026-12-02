/* Vykreslování a události.
   Záložky (TABS) a dlaždice registruje main.js, akce tlačítek si každý pohled
   registruje sám přes on('nazev', fn) – tlačítko pak má atribut data-a="nazev" (a případně data-i s ID). */
import {$,esc} from './util.js';
import {S,hooks,save} from './store.js';
import {ic} from './icons.js';

export const TABS=[];   /* {id, label, icon (název ikony z icons.js), view(), nav?:false = jen přes záhlaví} */
export const ui={tab:'home',syncDetail:''};
const ACTIONS={},SUBMITS={};
export const on=(a,fn)=>{ACTIONS[a]=fn};
export const onSubmit=(id,fn)=>{SUBMITS[id]=fn};
export const navTabs=()=>TABS.filter(t=>t.nav!==false);

/* po překreslení vrátí fokus na „stejný“ prvek (podle data-a a ID), aby klávesnice a čtečka nezačínaly od začátku */
const FK=['a','i','t','k','d'];
function focusKey(){
  const a=document.activeElement;
  if(!a||a===document.body||!a.dataset||!a.dataset.a||!a.closest('#main,#nav,header'))return null;
  return FK.filter(k=>a.dataset[k]!==undefined).map(k=>`[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('');
}

export function render(){
  const fk=focusKey();
  $('#nav').innerHTML=navTabs().map(t=>`<button data-a="tab" data-t="${t.id}" class="${t.id===ui.tab?'on':''}"${t.id===ui.tab?' aria-current="page"':''}>${ic(t.icon,'ni')}<span>${t.label}</span></button>`).join('');
  $('#gear').classList.toggle('on',ui.tab==='set');
  $('#main').innerHTML=(TABS.find(t=>t.id===ui.tab)||TABS[0]).view();
  if(fk){const e=document.querySelector(fk);if(e)e.focus({preventScroll:true})}
}
hooks.render=render;
export function go(t){ui.tab=t;render();scrollTo(0,0)}
on('tab',b=>go(b.dataset.t));

/* stav synchronizace v záhlaví: ok | busy | local | err; podrobnosti chyby se ukážou v Nastavení */
const SYNC_IC={ok:'ok',busy:'sync',local:'off',err:'warn'};
export function syncState(kind,label,detail=''){
  ui.syncDetail=detail;
  const p=$('#sync');p.className='pill k-'+kind;
  p.querySelector('.ico')?.remove();p.insertAdjacentHTML('afterbegin',ic(SYNC_IC[kind]||'ok'));
  $('#st').textContent=label;
  p.title=label;
}

/* krátké oznámení dole; s funkcí act nabídne tlačítko (výchozí „Vrátit“, to jde i Ctrl+Z).
   opt.label = text tlačítka, opt.ms = jak dlouho (0 = dokud se neklepne) */
let tt,lastUndo=null;
const hideToast=()=>{$('#toast').classList.remove('on');lastUndo=null};
export function toast(m,act,opt={}){
  const e=$('#toast'),label=opt.label||'Vrátit';e.replaceChildren();
  const s=document.createElement('span');s.textContent=m;e.append(s);
  lastUndo=act&&label==='Vrátit'?act:null;
  if(act){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{hideToast();act()};e.append(b)}
  e.classList.toggle('act',!!act);e.classList.add('on');
  clearTimeout(tt);const ms=opt.ms??(act?7000:2600);if(ms)tt=setTimeout(hideToast,ms);
}

/* smazání záznamů s možností vrátit: záznamy se vrátí na původní místo a náhrobek se zruší */
export function removeUndo(coll,ids,msg){
  const set=new Set(ids),gone=[];
  S[coll]=S[coll].filter((r,k)=>set.has(r.id)?(gone.push([k,r]),false):true);
  if(!gone.length)return;
  save();
  toast(msg,()=>{
    gone.forEach(([k,r])=>{delete S.del[r.id];if(!S[coll].some(x=>x.id===r.id))S[coll].splice(Math.min(k,S[coll].length),0,r)});
    save();toast('Vráceno');
  });
}

/* sdílený dialog #dlg: html formuláře + funkce, která po zavření dostane returnValue a data */
let dlgClose=null;
export function openDlg(html,onClose){
  const d=$('#dlg');$('#pf').innerHTML=html;
  d.returnValue='';   /* zavření Escem / gestem zpět nic neuloží */
  dlgClose=onClose;d.showModal();
}
$('#dlg').addEventListener('close',()=>{const f=dlgClose;dlgClose=null;if(f)f($('#dlg').returnValue,new FormData($('#pf')))});

/* výběr osoby (úkoly, události) */
export const whoOpts=(sel,who)=>['ab','a','b'].map(w=>`<option value="${w}"${w===sel?' selected':''}>${esc(who(w))}</option>`).join('');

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

/* klávesové zkratky (mimo textová pole): / nebo N = přidat, 1–5 = záložky, Ctrl+Z = vrátit smazání */
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  const typing=e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]');
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&lastUndo&&!typing){e.preventDefault();const f=lastUndo;hideToast();f();return}
  if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'||e.key==='n'||e.key==='N'){const i=document.querySelector('#main form.add input,#main .rbar input');if(i){e.preventDefault();i.focus()}}
  else if(/^[1-9]$/.test(e.key)){const t=navTabs()[+e.key-1];if(t){e.preventDefault();go(t.id)}}
});
