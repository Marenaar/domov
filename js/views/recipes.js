/* Recepty: hledání, oblíbené, dialog pro úpravu a přidání surovin na nákupní seznam. */
import {$,esc,uid,okUrl,lsJSON,lsSet} from '../util.js';
import {S,save} from '../store.js';
import {nz,lines,toShopping} from '../ingredients.js';
import {on,toast,removeUndo} from '../ui.js';
import {ic} from '../icons.js';

const por=n=>n+(n<5?' porce':' porcí');
const OPEN=new Set();let rid=null,RQ='';

function card(r){
  const meta=[r.t?r.t+' min':'',r.s?por(r.s):''].filter(Boolean).join(' · ');
  const L=lines(r.ing),St=lines(r.st).map(x=>x.replace(/^\d+[.)]\s*/,''));
  return `<details class="card rec" data-rid="${r.id}" data-s="${esc(nz(r.n+' '+r.ing))}"${OPEN.has(r.id)?' open':''}>
<summary><strong>${r.fav?ic('star','fav')+'<span class="vh">Oblíbený: </span>':''}${esc(r.n)}</strong>${meta?`<small>${meta}</small>`:''}${ic('chev','chev')}</summary>
${L.length?`<h4>Suroviny</h4>${L.map((x,k)=>`<label class="ing"><input type="checkbox" checked data-k="${k}"><span>${esc(x)}</span></label>`).join('')}<button class="btn" data-a="rtl" data-i="${r.id}">Přidat vybrané na nákup</button>`:''}
${St.length?`<h4>Postup</h4><ol>${St.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}
${okUrl(r.u)?`<p><a href="${esc(r.u)}" target="_blank" rel="noopener">Zdroj receptu</a></p>`:''}
<div class="racts"><button class="ghost${r.fav?' on':''}" data-a="rfav" data-i="${r.id}" aria-pressed="${!!r.fav}">${ic('star')}Oblíbený</button><button class="ghost" data-a="redit" data-i="${r.id}">Upravit</button><button class="ghost" data-a="rdel" data-i="${r.id}">Smazat</button></div></details>`;
}
function view(){
  const l=[...S.recipes].sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||a.n.localeCompare(b.n,'cs'));
  const q=nz(RQ.trim());
  return `<div class="rbar"><input id="rq" type="search" placeholder="Hledat recept nebo surovinu…" autocomplete="off" enterkeyhint="search" value="${esc(RQ)}" aria-label="Hledat recept"><button class="btn" data-a="rnew">${ic('plus')}Nový recept</button></div>`
    +(l.length?`<div class="cards" id="rl">${l.map(card).map((h,k)=>q&&!nz(l[k].n+' '+l[k].ing).includes(q)?h.replace('<details ','<details hidden '):h).join('')}</div>`
    :'<p class="empty">Zatím žádné recepty. Přidejte první a suroviny pak jedním klepnutím pošlete na nákupní seznam.</p>');
}

/* rozepsaný recept: zavření Escem nebo gestem zpět ho neztratí, otevře se příště znovu */
const DK='domov-draft';
const getDraft=()=>lsJSON(DK);
const setDraft=d=>lsSet(DK,d?JSON.stringify(d):'null');
const FIELDS=['n','s','t','ing','st','u'];
const formData=()=>Object.fromEntries(FIELDS.map(k=>[k,String(new FormData($('#rf')).get(k)||'')]));
let initial='';

function rdlg(r,fresh){
  rid=r?r.id:null;
  const dr=getDraft(),useDr=!fresh&&dr&&dr.rid===rid;
  const v=useDr?dr.data:r||{};
  $('#rf').innerHTML=`<h2 tabindex="-1" autofocus>${r?'Upravit recept':'Nový recept'}</h2>
${useDr?'<p class="note">Obnoven rozepsaný recept. <button type="button" class="link" data-a="rdrop">Zahodit rozepsané</button></p>':''}
<label class="f">Název<input name="n" required value="${esc(v.n||'')}" autocomplete="off"></label>
<div class="two"><label class="f">Porce<input name="s" type="number" min="1" inputmode="numeric" value="${esc(v.s||'')}"></label><label class="f">Čas (min)<input name="t" type="number" min="1" inputmode="numeric" value="${esc(v.t||'')}"></label></div>
<label class="f">Suroviny (jedna na řádek)<textarea name="ing" rows="6" placeholder="500 g mouky&#10;2 vejce">${esc(v.ing||'')}</textarea></label>
<label class="f">Postup (jeden krok na řádek)<textarea name="st" rows="6">${esc(v.st||'')}</textarea></label>
<label class="f">Odkaz na zdroj (nepovinné)<input name="u" type="url" inputmode="url" placeholder="https://…" value="${esc(v.u||'')}"></label>
<div class="acts">${r?'<button class="danger" value="del" formnovalidate>Smazat</button><span class="sp"></span>':''}<button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>`;
  initial=JSON.stringify(r?Object.fromEntries(FIELDS.map(k=>[k,String(r[k]||'')])):Object.fromEntries(FIELDS.map(k=>[k,''])));
  if(!$('#rd').open){$('#rd').returnValue='';$('#rd').showModal()}
}
$('#rd').addEventListener('close',()=>{
  const rv=$('#rd').returnValue,f=formData();
  if(rv==='x'){setDraft(null);return}
  if(rv==='del'){setDraft(null);const r=S.recipes.find(x=>x.id===rid);if(r){OPEN.delete(rid);removeUndo('recipes',[rid],'Smazáno: '+r.n)}return}
  if(rv!=='ok'){
    if(JSON.stringify(f)!==initial){setDraft({rid,data:f});toast('Rozepsaný recept je schovaný, otevře se příště')}
    return;
  }
  setDraft(null);
  const d={n:f.n.trim(),s:+f.s||0,t:+f.t||0,ing:f.ing.trim(),st:f.st.trim(),u:f.u.trim()};
  if(!d.n)return;
  const r=rid&&S.recipes.find(x=>x.id===rid);
  if(r)Object.assign(r,d);else S.recipes.push({id:uid(),fav:false,...d});
  save();
});
on('rdrop',()=>{setDraft(null);rdlg(rid&&S.recipes.find(x=>x.id===rid),true)});

on('rnew',()=>rdlg());
on('redit',(b,i)=>rdlg(S.recipes.find(x=>x.id===i)));
on('rdel',(b,i)=>{const r=S.recipes.find(x=>x.id===i);if(r){OPEN.delete(i);removeUndo('recipes',[i],'Smazáno: '+r.n)}});
on('rfav',(b,i)=>{const r=S.recipes.find(x=>x.id===i);if(r){r.fav=!r.fav;save()}});
on('rtl',(b,i)=>{
  const r=S.recipes.find(x=>x.id===i);if(!r)return;
  const L=lines(r.ing);
  const pick=[...b.closest('details').querySelectorAll('input[data-k]:checked')].map(x=>L[+x.dataset.k]).filter(Boolean);
  if(!pick.length){toast('Nic není zaškrtnuto');return}
  const add=toShopping(pick,S.items,uid),n=add.length;
  if(n){S.items.push(...add);save()}
  toast(n===pick.length?'Na nákupní seznam přidáno: '+n:n?'Přidáno: '+n+', zbytek už na seznamu je':'Vše už na seznamu je');
});
document.addEventListener('toggle',e=>{
  const d=e.target;if(d.dataset&&d.dataset.rid)d.open?OPEN.add(d.dataset.rid):OPEN.delete(d.dataset.rid);
},true);
document.addEventListener('input',e=>{
  if(e.target.id!=='rq')return;
  RQ=e.target.value;const q=nz(RQ.trim());
  document.querySelectorAll('#rl .rec').forEach(d=>d.hidden=!!q&&!d.dataset.s.includes(q));
});

export default {id:'rec',label:'Recepty',icon:'pot',view};
