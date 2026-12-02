/* Synchronizace přes soukromý GitHub Gist (soubor domov.json).
   dirty = místní změny, které ještě nejsou v gistu (přežije i zavření aplikace). */
import {lsGet,lsSet} from './util.js';
import {S,CFG,hooks,persist,resnap,saveCfg,setCfg} from './store.js';
import {merge,fp} from './model.js';
import {render,status,busyUI,on} from './ui.js';

let dirty=lsGet('domov-dirty')==='1',rev=0,timer=null;
function setDirty(v){dirty=v;if(v)rev++;lsSet('domov-dirty',v?'1':'')}
hooks.touched=()=>setDirty(true);
hooks.changed=()=>{clearTimeout(timer);if(CFG.token)timer=setTimeout(()=>sync(),1500)};

async function gh(path,opt={}){
  const r=await fetch('https://api.github.com'+path,{...opt,headers:{Authorization:'Bearer '+CFG.token,Accept:'application/vnd.github+json','Content-Type':'application/json'}});
  if(!r.ok)throw new Error('GitHub '+r.status);return r.json();
}
/* vrací true, pokud gist neobsahuje vše, co máme místně (je potřeba odeslat) */
async function pull(){
  if(!CFG.gist)return true;
  const g=await gh('/gists/'+CFG.gist),f=g.files['domov.json'];if(!f)return true;
  let c=f.content;if(f.truncated){const r=await fetch(f.raw_url);if(!r.ok)throw new Error('GitHub '+r.status);c=await r.text()}
  const R=JSON.parse(c),before=JSON.stringify(S);
  merge(S,R);resnap();persist(false);
  if(JSON.stringify(S)!==before&&!busyUI())render();
  return fp(S)!==fp(R);
}
async function push(){
  const body={files:{'domov.json':{content:JSON.stringify(S)}}};
  if(CFG.gist){await gh('/gists/'+CFG.gist,{method:'PATCH',body:JSON.stringify(body)})}
  else{const g=await gh('/gists',{method:'POST',body:JSON.stringify({description:'Domov – data',public:false,...body})});CFG.gist=g.id;saveCfg();if(!busyUI())render()}
}
/* jen jedna synchronizace najednou; požadavky během běhu se spojí do jedné další */
let busy=null,queued=false;
export function sync(){
  if(!CFG.token){status('Jen v tomto zařízení');return Promise.resolve()}
  if(busy){queued=true;return busy}
  busy=(async()=>{
    status('Synchronizuji…');
    try{
      const need=await pull();
      if(need||dirty){const r=rev;await push();if(r===rev)setDirty(false)}
      status('Synchronizováno '+new Date().toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'}));
    }catch(e){status('Chyba synchronizace ('+e.message+')'+(dirty?' – změny se odešlou později':''))}
  })().finally(()=>{busy=null;if(queued){queued=false;sync()}});
  return busy;
}
/* odkaz pro druhé zařízení: token, gist a Client ID zakódované (ne zašifrované!) v #cfg= */
on('link',()=>{
  const u=location.origin+location.pathname+'#cfg='+btoa(JSON.stringify({t:CFG.token,g:CFG.gist,c:CFG.gcid||''}));
  (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>status('Odkaz zkopírován, pošlete ho jen soukromě'),()=>prompt('Zkopírujte odkaz:',u));
});
function readShareLink(){
  if(!location.hash.startsWith('#cfg='))return;
  try{
    const o=JSON.parse(atob(location.hash.slice(5)));
    if(confirm('Tento odkaz nastaví sdílení dat přes GitHub gist '+(o.g||'(nový)')+'.\nData z tohoto zařízení se budou ukládat tam.\n\nPokračujte jen tehdy, když odkaz poslal někdo z domácnosti.')){
      setCfg({...CFG,token:o.t,gist:o.g,gcid:o.c,me:'b'});
    }
  }catch(e){}
  history.replaceState(null,'',location.pathname);
}

export function startSync(){
  readShareLink();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  addEventListener('online',()=>sync());
  setInterval(()=>{if(!document.hidden&&CFG.token)sync()},60000);
  sync();
}
