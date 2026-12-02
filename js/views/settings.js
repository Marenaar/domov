/* Nastavení: jména, sdílení mezi zařízeními, Google Client ID, záloha a obnova. */
import {$,esc,key} from '../util.js';
import {S,CFG,save,saveCfg,persist,replaceState,getSnap,resnap} from '../store.js';
import {fromBackup,merge} from '../model.js';
import {on,onSubmit,render,status} from '../ui.js';
import {sync,pending,auth,signIn,signOut,createHousehold,invite} from '../sync.js';
import {readGist} from '../gist.js';
import {gcid} from '../google.js';

const pn=p=>esc(S.names[p]||p);
function account(){
  const A=auth.acct;
  if(!auth.configured)return `<p class="sum">Sdílení zatím není nastavené: v souboru <code>js/config.js</code> chybí klíč Supabase. Do té doby jsou data jen v tomto zařízení.</p>`;
  if(!auth.ready)return '<p class="sum">Připojuji…</p>';
  if(auth.error&&!A)return `<p class="sum">Supabase je teď nedostupný (${esc(auth.error)}). Data zůstávají v tomto zařízení a odešlou se později.</p><p><button class="ghost" data-a="sbretry">Zkusit znovu</button></p>`;
  if(!A)return `<p class="sum">Přihlaste se Google účtem. Data se pak ukládají do společné domácnosti a uvidíte je na všech svých zařízeních.</p><p><button class="btn" data-a="signin">Přihlásit se přes Google</button></p>`;
  const who=`<p class="sum">Přihlášen(a) jako <strong>${esc(A.email)}</strong>.</p>`;
  if(!A.household)return who+`<p class="sum">Zatím nejste v žádné domácnosti. Pokud vás pozval partner, požádejte ho o pozvánku na e-mail <strong>${esc(A.email)}</strong> a pak klikněte na „Zkontrolovat pozvánku“. Jinak domácnost založte.</p>
  <p><button class="btn" data-a="mkhh">Založit domácnost</button> <button class="ghost" data-a="sbretry">Zkontrolovat pozvánku</button> <button class="ghost" data-a="signout">Odhlásit</button></p>`;
  const mem=A.members.map(m=>`<div class="row"><span class="t">${pn(m.person)}</span><small class="pr">${esc(m.email||'')}</small></div>`).join('');
  const inv=A.invites.map(m=>`<div class="row"><span class="t">${pn(m.person)} (pozvánka čeká)</span><small class="pr">${esc(m.email)}</small></div>`).join('');
  return who+`<div>${mem}${inv}</div>
  ${A.members.length<2?`<form class="add" id="finv" style="margin-top:10px"><input id="ie" type="email" placeholder="E-mail Google účtu partnera" required autocomplete="off"><button class="btn">Pozvat</button></form>`:''}
  <p><button class="ghost" data-a="signout">Odhlásit</button></p>`;
}
function migration(){
  if(!CFG.token||!CFG.gist)return '';
  const ok=auth.acct&&auth.acct.household;
  return `<div class="card"><h3>Převod ze starého sdílení</h3>
  <p class="sum">Toto zařízení má ještě nastavené sdílení přes GitHub Gist. Převod stáhne poslední data z gistu, sloučí je s daty v tomto zařízení, nahraje je do domácnosti a token z tohoto zařízení smaže. Gist zůstane na GitHubu jako záloha.</p>
  ${ok?'<p><button class="btn" data-a="migrate">Převést data z gistu</button></p>':'<p class="sum">Nejdřív se přihlaste a založte domácnost nebo přijměte pozvánku.</p>'}</div>`;
}

function view(){
  return `<div class="card"><h3>Jména</h3>
  <label class="f">První osoba<input id="na" value="${esc(S.names.a)}"></label>
  <label class="f">Druhá osoba<input id="nb" value="${esc(S.names.b)}"></label>
  <p><button class="btn" data-a="savecfg">Uložit jména</button></p></div>
  <div class="card"><h3>Sdílení mezi zařízeními</h3>
  ${account()}</div>
  ${migration()}
  <div class="card"><h3>Google kalendář</h3>
  <p class="sum">Události z vašich kalendářů v Googlu se jen čtou a zobrazí se oběma. Každý je načte na svém zařízení tlačítkem v kalendáři.</p>
  <label class="f">Google Client ID${gcid()&&!CFG.gcid?' (výchozí z js/config.js)':''}<input id="gc" value="${esc(CFG.gcid||'')}" placeholder="${esc(gcid())}" autocomplete="off"></label>
  ${auth.acct&&auth.acct.person?`<p class="sum">Toto zařízení patří: ${pn(auth.acct.person)} (podle přihlášení)</p>`:`<label class="f">Toto zařízení patří<select id="me"><option value="a" ${CFG.me!=='b'?'selected':''}>${esc(S.names.a)}</option><option value="b" ${CFG.me==='b'?'selected':''}>${esc(S.names.b)}</option></select></label>`}
  <details style="margin-top:10px"><summary>Jak získat Client ID</summary><ol>
  <li>Na console.cloud.google.com vytvořte projekt a v části API a služby zapněte Google Calendar API.</li>
  <li>Nastavte obrazovku souhlasu: typ Externí, stav Testování, a přidejte oba e-maily jako testovací uživatele.</li>
  <li>Pověření → Vytvořit pověření → ID klienta OAuth → Webová aplikace. Do Autorizovaných zdrojů JavaScriptu zadejte adresu této aplikace bez cesty (např. https://marenaar.github.io).</li>
  <li>Zkopírované Client ID vložte sem. Při přihlášení se zobrazí varování o neověřené aplikaci: zvolte Rozšířené a pokračujte.</li></ol></details>
  <p><button class="btn" data-a="savecfg">Uložit nastavení</button> <button class="ghost" data-a="gsync">Načíst Google kalendář</button></p></div>
  <div class="card"><h3>Záloha</h3><p>
  <button class="ghost" data-a="exp">Stáhnout zálohu</button>
  <label class="ghost" style="cursor:pointer">Nahrát zálohu<input type="file" id="imp" accept=".json" hidden></label></p></div>`;
}

on('savecfg',()=>{
  const n={a:$('#na').value.trim()||'Já',b:$('#nb').value.trim()||'Manželka'};
  if(n.a!==S.names.a||n.b!==S.names.b){S.names=n;S.namesM=Date.now()}
  CFG.gcid=$('#gc').value.trim();if($('#me'))CFG.me=$('#me').value;saveCfg();persist();render();sync();
  status('Nastavení uloženo');
});
/* chyby z účtu ukážeme ve stavovém řádku, aby uživatel věděl, co se stalo */
const act=f=>()=>f().catch(e=>status('Chyba: '+e.message));
on('signin',act(signIn));
on('signout',act(signOut));
on('mkhh',act(createHousehold));
on('sbretry',()=>location.reload());
onSubmit('finv',act(async()=>{await invite($('#ie').value.trim());status('Pozvánka uložena. Partner se teď přihlásí svým Google účtem.')}));
on('migrate',act(async()=>{
  status('Stahuji data z gistu…');
  const R=await readGist(CFG.token,CFG.gist),before=JSON.stringify(S.names);
  merge(S,R);if(JSON.stringify(S.names)!==before||R.names)S.namesM=Date.now();
  resnap();persist(false);render();
  await sync();
  if(pending())throw new Error('data se nepodařilo odeslat, token zůstává – zkuste to znovu');
  CFG.token='';CFG.gist='';saveCfg();render();
  status('Data z gistu převedena do domácnosti');
}));
on('exp',()=>{
  const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  l.download='domov-'+key(new Date())+'.json';l.click();
});
document.addEventListener('change',e=>{
  if(e.target.id!=='imp'||!e.target.files[0])return;
  const r=new FileReader();
  r.onload=()=>{
    let D;try{D=JSON.parse(r.result);if(!Array.isArray(D.items)||!Array.isArray(D.stores))throw 0}catch(x){alert('Soubor se nepodařilo načíst.');return}
    if(!confirm('Obnovit data ze zálohy? Současný stav na všech propojených zařízeních bude nahrazen.'))return;
    replaceState(fromBackup(D,S,getSnap()));save();
  };
  r.readAsText(e.target.files[0]);e.target.value='';
});

export default {id:'set',label:'Nastavení',icon:'⚙️',view,tile:{o:6,h:'Nastavení',sm:()=>'Jména, sdílení, záloha'}};
