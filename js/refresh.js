/* Obnovení: stáhne změny z domácnosti a načte aplikaci znovu (s nejnovější verzí souborů).
   Spouští se tlačítkem v záhlaví, stažením stránky dolů na telefonu nebo z upozornění na novou verzi. */
import {$} from './util.js';
import {on,toast,syncState} from './ui.js';
import {sync} from './sync.js';

const wait=ms=>new Promise(r=>setTimeout(r,ms));
let running=false;
export async function refresh(){
  if(running)return;running=true;
  $('#reload').classList.add('spin');syncState('busy','Obnovuji…');
  try{
    const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
    /* nejdřív odeslat a stáhnout data (nejvýš 6 s), ať se nic neztratí; pak novou verzi aplikace */
    await Promise.race([Promise.all([sync(),reg&&reg.update().catch(()=>{})]),wait(6000)]);
  }catch(e){}
  location.reload();
}
on('reload',()=>refresh());

/* nová verze: service worker převzal stránku → nabídnout načtení */
if('serviceWorker' in navigator&&navigator.serviceWorker.controller){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!running)toast('Je k dispozici nová verze aplikace',()=>location.reload(),{label:'Načíst',ms:0})});
}
/* při návratu do aplikace se podívat po nové verzi */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!navigator.serviceWorker)return;
  navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{});
});

/* stažení dolů na telefonu (jen nahoře na stránce, mimo kalendářní mřížku a pole) */
const LIM=80;let y0=null,dy=0;
const ptr=()=>$('#ptr');
function show(d){const p=ptr(),k=Math.min(d/LIM,1);p.style.transform=`translate(-50%,${Math.min(d,LIM*1.4)*.6}px) rotate(${k*270}deg)`;p.style.opacity=k;p.classList.toggle('ready',d>=LIM)}
function reset(){const p=ptr();p.style.transform='';p.style.opacity='';p.classList.remove('ready');y0=null;dy=0}
document.addEventListener('touchstart',e=>{
  y0=null;
  if(scrollY>0||running||document.querySelector('dialog[open]')||e.touches.length>1)return;
  if(e.target.closest('.cal,input,textarea,select,nav'))return;
  y0=e.touches[0].clientY;
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(y0===null)return;
  dy=e.touches[0].clientY-y0;
  if(dy<=0||scrollY>0){reset();return}
  show(dy);
},{passive:true});
document.addEventListener('touchend',()=>{
  if(y0===null)return;
  if(dy>=LIM){ptr().classList.add('spin');refresh()}else reset();
},{passive:true});
