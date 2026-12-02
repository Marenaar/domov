/* Nastavení: jména, sdílení mezi zařízeními, Google Client ID, záloha a obnova. */
import {$,esc,key} from '../util.js';
import {S,CFG,save,saveCfg,persist,replaceState,getSnap} from '../store.js';
import {fromBackup} from '../model.js';
import {on,render} from '../ui.js';
import {sync} from '../sync.js';

function view(){
  return `<div class="card"><h3>Jména</h3>
  <label class="f">První osoba<input id="na" value="${esc(S.names.a)}"></label>
  <label class="f">Druhá osoba<input id="nb" value="${esc(S.names.b)}"></label></div>
  <div class="card"><h3>Sdílení mezi zařízeními</h3>
  <p class="sum">Data zůstávají v prohlížeči. Pro sdílení s manželkou vložte na obou zařízeních stejný GitHub token; data se uloží do soukromého gistu. Doporučený je token typu „fine-grained“ jen s oprávněním Gists (čtení a zápis) a s datem vypršení.</p>
  <label class="f">GitHub token<input id="tk" type="password" value="${esc(CFG.token)}" autocomplete="off"></label>
  <label class="f">ID gistu (vyplní se samo po první synchronizaci)<input id="gi" value="${esc(CFG.gist)}"></label>
  <p><button class="btn" data-a="savecfg">Uložit a synchronizovat</button> <button class="ghost" data-a="link">Zkopírovat odkaz pro druhého</button></p></div>
  <div class="card"><h3>Google kalendář</h3>
  <p class="sum">Události z vašich kalendářů v Googlu se jen čtou a zobrazí se oběma. Každý je načte na svém zařízení tlačítkem v kalendáři.</p>
  <label class="f">Google Client ID<input id="gc" value="${esc(CFG.gcid||'')}" autocomplete="off"></label>
  <label class="f">Toto zařízení patří<select id="me"><option value="a" ${CFG.me!=='b'?'selected':''}>${esc(S.names.a)}</option><option value="b" ${CFG.me==='b'?'selected':''}>${esc(S.names.b)}</option></select></label>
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
  S.names.a=$('#na').value.trim()||'Já';S.names.b=$('#nb').value.trim()||'Manželka';
  CFG.token=$('#tk').value.trim();CFG.gist=$('#gi').value.trim();CFG.gcid=$('#gc').value.trim();CFG.me=$('#me').value;saveCfg();persist();sync().then(render);
});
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
