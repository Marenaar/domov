/* Nákup: položky seskupené podle nejlevnějšího obchodu, dialog s cenami, „Koupit znovu“ z historie. */
import {$,esc,uid,kc,href,parsePrice,fmtNum} from '../util.js';
import {S,save} from '../store.js';
import {best,remember,findHist,again} from '../model.js';
import {on,onSubmit,openDlg,removeUndo,toast} from '../ui.js';
import {ic} from '../icons.js';

/* ceny jen pro obchody, které existují */
const live=p=>Object.fromEntries(Object.entries(p||{}).filter(([k,v])=>v>0&&S.stores.some(s=>s.id===k)));

function row({it,b}){
  return `<div class="row item${it.done?' done':''}">
    <label class="chk"><input type="checkbox" data-a="chk" data-i="${it.id}" ${it.done?'checked':''}><span class="t">${it.q>1?`<b class="q">${it.q}×</b> `:''}${esc(it.n)}</span></label>
    <button class="edit" data-a="price" data-i="${it.id}" aria-label="Upravit: ${esc(it.n)}"><span class="${b?'pr':'miss'}">${b?kc(b.pr*it.q):'Doplnit cenu'}</span>${ic('pen')}</button></div>`;
}

function view(){
  const g={};let save_=0,sum=0;
  S.items.forEach(it=>{const b=best(it,S.stores),k=b?b.id:'none';(g[k]=g[k]||[]).push({it,b})});
  const openIn=k=>g[k].filter(x=>!x.it.done).length;
  /* obchod s nejvíc nekoupenými nahoře, obchody s vším koupeným a „Bez ceny“ na konci */
  const order=S.stores.map(s=>s.id).filter(k=>g[k]).sort((a,b)=>(openIn(b)>0)-(openIn(a)>0)||openIn(b)-openIn(a));
  if(g.none)order.push('none');
  const cards=order.map(k=>{
    const list=g[k].sort((a,b)=>a.it.done-b.it.done),st=S.stores.find(s=>s.id===k),left=list.filter(x=>!x.it.done);
    const tot=left.filter(x=>x.b).reduce((s,x)=>s+x.b.pr*x.it.q,0);
    left.filter(x=>x.b).forEach(x=>save_+=(x.b.max-x.b.pr)*x.it.q);sum+=tot;
    const head=st?`<span class="nm">${esc(st.n)}<a class="ext" href="${href(st.u)}" target="_blank" rel="noopener" aria-label="Web obchodu ${esc(st.n)}">${ic('ext')}</a></span><small>${left.length?kc(tot):'vše koupeno'}</small>`
      :`<span class="nm">Bez ceny</span><small>doplňte cenu, zařadí se k nejlevnějšímu</small>`;
    return `<section class="card shop${left.length?'':' alldone'}"><h2>${head}</h2>${list.map(row).join('')}</section>`;
  }).join('');
  const open=S.items.filter(i=>!i.done).length,bought=S.items.filter(i=>i.done).length;
  const ag=again(S);
  const againH=ag.length?`<section class="again"><h2>Koupit znovu</h2><div class="chips">${ag.map(h=>`<button class="chip" data-a="again" data-i="${h.id}">${ic('plus')}${esc(h.n)}</button>`).join('')}</div></section>`:'';
  return `<form class="add" id="fa"><input id="ni" class="main" list="hl" placeholder="Co koupit?" aria-label="Co koupit" required autocomplete="off" enterkeyhint="done">
  <div class="opts"><label class="mini">Počet<input id="nq" type="number" min="1" value="1" inputmode="numeric"></label></div>
  <button class="btn">Přidat</button></form>
  <datalist id="hl">${S.hist.map(h=>`<option value="${esc(h.n)}">`).join('')}</datalist>
  ${S.items.length?`<p class="sum">${open?`Zbývá koupit <strong>${open}</strong>${sum?` za ${kc(sum)}`:''}${save_>0.5?` · ušetříte ${kc(save_)} oproti nejdražším cenám`:''}`:'Vše koupeno'}</p>
  <div class="cards">${cards}</div>
  ${bought?`<p><button class="ghost" data-a="clear">Smazat koupené (${bought})</button></p>`:''}`
  :'<p class="empty">Seznam je prázdný. Přidejte položku a u každé vyplňte ceny v obchodech – aplikace ji zařadí k tomu nejlevnějšímu.</p>'}
  ${againH}`;
}

/* nová položka; známou položku z historie doplní o minulé ceny */
function add(n,q){
  const h=findHist(S,n),p=h?live(h.p):{};
  S.items.push({id:uid(),n:h?h.n:n,q:q||(h&&h.q)||1,p,done:false});
  save();
  if(Object.keys(p).length)toast('Ceny doplněny z minula');
}
onSubmit('fa',()=>{const q=+$('#nq').value||1;add($('#ni').value.trim(),Math.max(1,q));$('#ni').focus()});
on('again',(b,i)=>{const h=S.hist.find(x=>x.id===i);if(h)add(h.n,h.q)});
on('chk',(b,i)=>{const it=S.items.find(x=>x.id===i);if(it){it.done=b.checked;if(it.done)remember(S,it);save()}});
on('clear',()=>{const ids=S.items.filter(x=>x.done).map(x=>x.id);removeUndo('items',ids,'Smazáno koupených: '+ids.length)});

/* dialog s názvem, počtem a cenami; položka se při zavření hledá znovu podle ID,
   protože synchronizace mezitím mohla objekt nahradit */
const PRICE='\\d+([.,]\\d{1,2})?';
on('price',(b,i)=>{
  const it=S.items.find(x=>x.id===i);if(!it)return;
  const bb=best(it,S.stores);
  /* obchody, kde už někdy byla cena, jsou nahoře; ostatní schované pod „Další obchody“ */
  const used=new Set();[...S.items,...S.hist].forEach(x=>Object.keys(live(x.p)).forEach(k=>used.add(k)));
  const row=s=>{const v=it.p&&it.p[s.id],top=bb&&bb.id===s.id;
    return `<label class="price${top?' top':''}"><span>${esc(s.n)}${top?'<em>nejlevnější</em>':''}</span><input name="${esc(s.id)}" type="text" inputmode="decimal" pattern="${PRICE}" title="Cena v Kč, např. 49,90" placeholder="–" autocomplete="off" value="${fmtNum(v)}"></label>`};
  const A=used.size?S.stores.filter(s=>used.has(s.id)):S.stores,B=used.size?S.stores.filter(s=>!used.has(s.id)):[];
  openDlg(`<h2 tabindex="-1" autofocus>Upravit položku</h2>
<div class="dhead"><label class="f">Název<input name="_n" required value="${esc(it.n)}" autocomplete="off"></label><label class="f qn">Počet<input name="_q" type="number" min="1" inputmode="numeric" value="${esc(it.q||1)}"></label></div>
<p class="hint">Cena za kus nebo balení v Kč. Stačí obchody, kde nakupujete.</p>
<div class="prices">${A.map(row).join('')}</div>
${B.length?`<details class="more"><summary>Další obchody (${B.length})</summary><div class="prices">${B.map(row).join('')}</div></details>`:''}
<div class="acts"><button class="danger" value="del" formnovalidate>Smazat</button><span class="sp"></span><button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>`,
  (rv,F)=>{
    const it=S.items.find(x=>x.id===i);if(!it)return;
    if(rv==='del'){removeUndo('items',[i],'Smazáno: '+it.n);return}
    if(rv!=='ok')return;
    it.n=String(F.get('_n')||'').trim()||it.n;it.q=Math.max(1,+F.get('_q')||1);
    it.p={};F.forEach((v,k)=>{const n=parsePrice(v);if(k[0]!=='_'&&n>0)it.p[k]=n});
    if(Object.keys(it.p).length)remember(S,it);
    save();
  });
});

export default {id:'shop',label:'Nákup',icon:'cart',view};
