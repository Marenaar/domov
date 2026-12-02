/* Nastavení: účet a sdílení, obchody, Google kalendář, záloha a obnova. */
import {$,esc,key,human} from '../util.js';
import {S,CFG,save,saveCfg,persist,replaceState,getSnap,resnap} from '../store.js';
import {fromBackup,merge} from '../model.js';
import {on,onSubmit,render,toast,ui,busyUI} from '../ui.js';
import {loadChangelog,parse,toHTML} from '../changelog.js';
import {storesCard} from './stores.js';
import {sync,pending,auth,signIn,signOut,createHousehold,invite,setNickname} from '../sync.js';
import {readGist} from '../gist.js';
import {gcid} from '../google.js';

const pn=p=>esc(S.names[p]||p);
/* technická podrobnost chyby schovaná pod rozbalením (dlouhé adresy se zalomí) */
const detail=m=>m?`<details class="det"><summary>Podrobnosti</summary><code>${esc(m)}</code></details>`:'';
/* jména bez přihlášení (po přihlášení se berou z přezdívek členů domácnosti) */
const namesForm=()=>`<form id="fnames" class="names"><p class="sum">Jak se v aplikaci jmenujete (úkoly, kalendář):</p><div class="two"><label class="f">První<input name="a" required maxlength="40" value="${esc(S.names.a)}" autocomplete="off"></label><label class="f">Druhý<input name="b" required maxlength="40" value="${esc(S.names.b)}" autocomplete="off"></label></div><p><button class="ghost">Uložit jména</button></p></form>`;
function account(){
  const A=auth.acct;
  if(!auth.configured)return `<p class="sum">Sdílení zatím není nastavené, data jsou jen v tomto zařízení.</p>${namesForm()}`;
  if(!auth.ready)return '<p class="sum">Připojuji…</p>';
  if(auth.error&&!A)return `<p class="sum"><strong>${human(auth.error)}.</strong> Data zůstávají v tomto zařízení a odešlou se, až bude spojení.</p><p><button class="btn" data-a="sbretry">Zkusit znovu</button></p>${detail(auth.error)}${namesForm()}`;
  if(!A)return `<p class="sum">Přihlaste se Google účtem. Data se pak ukládají do společné domácnosti a uvidíte je na všech svých zařízeních.</p><p><button class="btn" data-a="signin">Přihlásit se přes Google</button></p>${namesForm()}`;
  const who=`<p class="sum">Přihlášen(a) jako <strong>${esc(A.email)}</strong>.</p>`;
  if(!A.household)return who+`<p class="sum">Zatím nejste v žádné domácnosti. Pokud vás pozval partner, požádejte ho o pozvánku na e-mail <strong>${esc(A.email)}</strong> a pak klikněte na „Zkontrolovat pozvánku“. Jinak domácnost založte.</p>
  <p class="btns"><button class="btn" data-a="mkhh">Založit domácnost</button> <button class="ghost" data-a="sbretry">Zkontrolovat pozvánku</button> <button class="ghost" data-a="signout">Odhlásit</button></p>`;
  const err=auth.syncErr?`<div class="alert"><p><strong>${human(auth.syncErr)}.</strong> Změny zůstaly v tomto zařízení a odešlou se při dalším pokusu.</p><p><button class="ghost" data-a="syncnow">Zkusit znovu</button></p>${detail(auth.syncErr)}</div>`:'';
  const mem=A.members.map(m=>`<div class="row"><span class="t">${pn(m.person)}</span><small class="pr">${esc(m.email||'')}</small></div>`).join('');
  const inv=A.invites.map(m=>`<div class="row"><span class="t">${pn(m.person)} (pozvánka čeká)</span><small class="pr">${esc(m.email)}</small></div>`).join('');
  const me=A.members.find(m=>m.person===A.person)||{};
  return who+err+`<form class="add" id="fnick"><input id="nick" class="main" value="${esc(me.nickname||'')}" maxlength="40" required autocomplete="off" aria-label="Moje přezdívka" placeholder="Moje přezdívka"><button class="btn">Uložit přezdívku</button></form>
  <div>${mem}${inv}</div>
  ${A.members.length<2?`<form class="add" id="finv"><input id="ie" class="main" type="email" placeholder="E-mail Google účtu partnera" aria-label="E-mail partnera" required autocomplete="off"><button class="btn">Pozvat</button></form>`:''}
  <p><button class="ghost" data-a="signout">Odhlásit</button></p>`;
}
function migration(){
  if(!CFG.token||!CFG.gist)return '';
  const ok=auth.acct&&auth.acct.household;
  return `<section class="card"><h2>Převod ze starého sdílení</h2>
  <p class="sum">Toto zařízení má ještě nastavené sdílení přes GitHub Gist. Převod stáhne poslední data z gistu, sloučí je s daty v tomto zařízení, nahraje je do domácnosti a token z tohoto zařízení smaže. Gist zůstane na GitHubu jako záloha.</p>
  ${ok?'<p><button class="btn" data-a="migrate">Převést data z gistu</button></p>':'<p class="sum">Nejdřív se přihlaste a založte domácnost nebo přijměte pozvánku.</p>'}</section>`;
}
function google(){
  const has=!!gcid();
  const mine=auth.acct&&auth.acct.person?`<p class="sum">Toto zařízení patří: ${pn(auth.acct.person)} (podle přihlášení)</p>`
    :`<label class="f">Toto zařízení patří<select id="me"><option value="a" ${CFG.me!=='b'?'selected':''}>${esc(S.names.a)}</option><option value="b" ${CFG.me==='b'?'selected':''}>${esc(S.names.b)}</option></select></label>`;
  return `<section class="card"><h2>Google kalendář</h2>
  <p class="sum">Události z vašeho Google kalendáře se jen čtou a uvidíte je oba. Každý je načte na svém zařízení.</p>
  ${mine}
  ${has?'<p><button class="btn" data-a="gsync">Načíst můj Google kalendář</button></p>':'<p class="sum">Import ještě není zapnutý. Jednou ho nastaví ten, kdo aplikaci spravuje (Pokročilé níže).</p>'}
  <details class="det"${has?'':' open'}><summary>Pokročilé: vlastní Google Client ID</summary>
  <label class="f">Google Client ID${gcid()&&!CFG.gcid?' (výchozí z js/config.js)':''}<input id="gc" value="${esc(CFG.gcid||'')}" placeholder="${esc(gcid())}" autocomplete="off"></label>
  <ol class="how">
  <li>Na console.cloud.google.com vytvořte projekt a v části API a služby zapněte Google Calendar API.</li>
  <li>Nastavte obrazovku souhlasu: typ Externí, stav Testování, a přidejte oba e-maily jako testovací uživatele.</li>
  <li>Pověření → Vytvořit pověření → ID klienta OAuth → Webová aplikace. Do Autorizovaných zdrojů JavaScriptu zadejte adresu této aplikace bez cesty (např. https://marenaar.github.io).</li>
  <li>Zkopírované Client ID vložte sem. Při přihlášení se zobrazí varování o neověřené aplikaci: zvolte Rozšířené a pokračujte.</li></ol>
  <p><button class="ghost" data-a="savecfg">Uložit Client ID</button></p></details></section>`;
}

/* Co je nového (z CHANGELOG.md); načte se poprvé při otevření Nastavení */
let CL=null;
function news(){
  if(CL===null){CL=[];loadChangelog().then(t=>{CL=parse(t);if(ui.tab==='set'&&!busyUI())render()})}
  if(!CL.length)return '';
  return `<section class="card news" id="news"><h2>Co je nového <small>verze ${esc(CL[0].v)}</small></h2>${toHTML(CL,2)}${CL.length>2?`<details class="det"><summary>Starší verze</summary>${toHTML(CL.slice(2),99)}</details>`:''}</section>`;
}

function view(){
  return `<section class="card"><h2>Účet a sdílení</h2>
  ${account()}</section>
  ${migration()}
  ${storesCard()}
  ${google()}
  <section class="card"><h2>Záloha</h2><p class="btns">
  <button class="ghost" data-a="exp">Stáhnout zálohu</button>
  <label class="ghost file">Nahrát zálohu<input type="file" id="imp" accept=".json,application/json"></label></p></section>
  ${news()}
  <p class="sum kbd">Na počítači: <kbd>/</kbd> přidat položku, <kbd>1</kbd>–<kbd>5</kbd> záložky, <kbd>←</kbd> <kbd>→</kbd> měsíc v kalendáři, <kbd>Ctrl</kbd>+<kbd>Z</kbd> vrátit smazání.</p>`;
}

on('savecfg',()=>{CFG.gcid=$('#gc').value.trim();saveCfg();render();toast('Client ID uloženo')});
document.addEventListener('change',e=>{if(e.target.id==='me'){CFG.me=e.target.value;saveCfg();persist();sync();toast('Uloženo')}});
onSubmit('fnames',f=>{const F=new FormData(f);S.names={a:String(F.get('a')).trim()||S.names.a,b:String(F.get('b')).trim()||S.names.b};save();toast('Jména uložena')});
on('syncnow',()=>sync().then(render));
/* chyby z účtu jako srozumitelné oznámení */
const act=f=>()=>f().catch(e=>toast(human(e.message)+' – zkuste to znovu'));
on('signin',act(signIn));
on('signout',act(signOut));
on('mkhh',act(createHousehold));
on('sbretry',()=>location.reload());
onSubmit('fnick',act(async()=>{await setNickname($('#nick').value.trim());toast('Přezdívka uložena')}));
onSubmit('finv',act(async()=>{await invite($('#ie').value.trim());toast('Pozvánka uložena. Partner se teď přihlásí svým Google účtem.')}));
on('migrate',act(async()=>{
  toast('Stahuji data z gistu…');
  const R=await readGist(CFG.token,CFG.gist);
  merge(S,R);
  resnap();persist(false);render();
  await sync();
  if(pending())throw new Error('data se nepodařilo odeslat, token zůstává – zkuste to znovu');
  CFG.token='';CFG.gist='';saveCfg();render();
  toast('Data z gistu převedena do domácnosti');
}));
on('exp',()=>{
  const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  l.download='domov-'+key(new Date())+'.json';l.click();
});
document.addEventListener('change',e=>{
  if(e.target.id!=='imp'||!e.target.files[0])return;
  const r=new FileReader();
  r.onload=()=>{
    let D;try{D=JSON.parse(r.result);if(!Array.isArray(D.items)||!Array.isArray(D.stores))throw 0}catch(x){toast('Tohle není záloha z Domova – vyberte soubor domov-….json');return}
    if(!confirm('Obnovit data ze zálohy? Současný stav na všech propojených zařízeních bude nahrazen.'))return;
    replaceState(fromBackup(D,S,getSnap()));save();
  };
  r.readAsText(e.target.files[0]);e.target.value='';
});

export default {id:'set',label:'Nastavení',icon:'gear',view,nav:false};
