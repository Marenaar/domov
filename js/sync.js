/* Synchronizace přes Supabase.
   Přihlášení Google účtem (Supabase Auth), data v tabulce records (viz supabase/schema.sql).
   Postup synchronizace: stáhnout novinky od posledního kurzoru → sloučit → odeslat, co je místně novější.
   Bez sítě nebo bez přihlášení aplikace funguje dál nad localStorage a změny se odešlou později. */
import {lsJSON,lsSet,isNet} from './util.js';
import {S,CFG,hooks,persist,resnap,saveCfg} from './store.js';
import {outgoing,markSent,applyRows} from './records.js';
import {render,syncState,busyUI} from './ui.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const LIB='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm';
const PAGE=1000,CHUNK=500,OVERLAP=10000;

/* acct = výsledek my_info(): {household, email, person, members, invites}; null = nepřihlášen */
export const auth={ready:false,configured:!!SUPABASE_KEY,acct:null,error:'',syncErr:''};
let sb=null,channel=null,timer=null;

/* stav synchronizace tohoto zařízení: domácnost, kurzor stahování a co server má */
let meta=lsJSON('domov-sb')||{};
const saveMeta=()=>lsSet('domov-sb',JSON.stringify(meta));
function useHousehold(h){if(meta.hh!==h){meta={hh:h,cursor:null,known:{}};saveMeta()}}

async function client(){
  if(!SUPABASE_KEY)return null;
  if(!sb){
    const {createClient}=await import(LIB);
    sb=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
  }
  return sb;
}
async function rpc(name,args){const {data,error}=await sb.rpc(name,args);if(error)throw new Error(error.message);return data}

/* načte účet; nového uživatele zkusí přidat do domácnosti podle pozvánky */
async function loadAccount(session){
  auth.acct=null;auth.error='';
  if(!session){stopRealtime();return}
  let info=await rpc('my_info');
  if(!info.household&&await rpc('accept_invite'))info=await rpc('my_info');
  auth.acct=info;applyNicknames();
  if(info.household){
    useHousehold(info.household);
    if(info.person&&CFG.me!==info.person){CFG.me=info.person;saveCfg()}
    startRealtime(info.household);
  }
}
/* jména v aplikaci = přezdívky členů domácnosti (každý si svou mění v Nastavení) */
function applyNicknames(){
  const A=auth.acct;if(!A||!A.household)return;
  const before=JSON.stringify(S.names);
  A.members.forEach(m=>{if(m.nickname&&(m.person==='a'||m.person==='b'))S.names[m.person]=m.nickname});
  if(JSON.stringify(S.names)!==before){persist(false);if(!busyUI())render()}
}
function startRealtime(h){
  stopRealtime();
  channel=sb.channel('domov-'+h)
    .on('postgres_changes',{event:'*',schema:'public',table:'records',filter:'household_id=eq.'+h},()=>schedule(300))
    .subscribe();
}
function stopRealtime(){if(channel){sb.removeChannel(channel);channel=null}}

const online=()=>!!(sb&&auth.acct&&auth.acct.household);
function schedule(ms=1500){clearTimeout(timer);if(online())timer=setTimeout(()=>sync(),ms)}
hooks.changed=()=>schedule();

async function pull(){
  const rows=[];
  let since=meta.cursor?{srv:new Date(Date.parse(meta.cursor.srv)-OVERLAP).toISOString(),id:''}:null;
  for(;;){
    const page=await rpc('pull_records',{since_srv:since&&since.srv,since_id:since?since.id:'',lim:PAGE});
    rows.push(...page);
    if(page.length<PAGE)break;
    const l=page[page.length-1];since={srv:l.srv,id:l.id};
  }
  if(!rows.length)return;
  const before=JSON.stringify(S);
  applyRows(S,rows,meta.known);resnap();persist(false);
  const l=rows[rows.length-1];
  if(!meta.cursor||l.srv>meta.cursor.srv||Date.parse(l.srv)>Date.parse(meta.cursor.srv))meta.cursor={srv:l.srv,id:l.id};
  saveMeta();
  if(JSON.stringify(S)!==before&&!busyUI())render();
}
async function push(){
  const rows=outgoing(S,meta.known);
  for(let i=0;i<rows.length;i+=CHUNK){
    const part=rows.slice(i,i+CHUNK);
    await rpc('push_records',{rows:part});
    markSent(part,meta.known);saveMeta();
  }
}
export const pending=()=>online()?outgoing(S,meta.known||{}).length:0;

/* jen jedna synchronizace najednou; požadavky během běhu se spojí do jedné další */
let busy=null,queued=false;
export function sync(){
  if(!online()){
    if(!auth.ready)syncState('busy','Připojuji…');
    else if(auth.error)syncState(isNet(auth.error)?'local':'err',isNet(auth.error)?'Offline':'Nesdílí se',auth.error);
    else syncState('local',!auth.configured||!auth.acct?'Jen tady':'Bez domácnosti');
    return Promise.resolve();
  }
  if(busy){queued=true;return busy}
  busy=(async()=>{
    syncState('busy','Ukládám…');
    try{
      await pull();await push();
      auth.acct=await rpc('my_info');applyNicknames();   /* partner mohl změnit přezdívku */
      const had=auth.syncErr;auth.syncErr='';if(had&&!busyUI())render();
      syncState('ok','Uloženo '+new Date().toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'}));
    }catch(e){
      const had=auth.syncErr;auth.syncErr=e.message;if(!had&&!busyUI())render();
      syncState(isNet(e.message)?'local':'err',isNet(e.message)?'Offline':'Neodesláno',e.message);
    }
  })().finally(()=>{busy=null;if(queued){queued=false;sync()}});
  return busy;
}

/* ---------- účet (volá Nastavení) ---------- */
export async function signIn(){
  await client();
  const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
  if(error)throw new Error(error.message);
}
export async function signOut(){if(sb){stopRealtime();await sb.auth.signOut()}auth.acct=null;render();sync()}
export async function createHousehold(){await rpc('create_household');await refresh()}
export async function setNickname(n){await rpc('set_nickname',{p_nickname:n});await refresh()}
export async function invite(email){await rpc('invite',{p_email:email});await refresh()}
export async function refresh(){const {data}=await sb.auth.getSession();await loadAccount(data.session);render();return sync()}

export async function startSync(){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  addEventListener('online',()=>sync());
  setInterval(()=>{if(!document.hidden)sync()},60000);
  if(!SUPABASE_KEY){auth.ready=true;sync();return}
  try{
    await client();
    const {data}=await sb.auth.getSession();
    if(/[?&]code=/.test(location.search))history.replaceState(null,'',location.pathname);
    await loadAccount(data.session);
    sb.auth.onAuthStateChange((ev,session)=>{
      if(ev==='SIGNED_IN'||ev==='SIGNED_OUT')setTimeout(()=>loadAccount(session).then(()=>{render();sync()}).catch(e=>{auth.error=e.message;render()}),0);
    });
  }catch(e){auth.error=e.message}
  auth.ready=true;
  if(!busyUI())render();
  sync();
}
