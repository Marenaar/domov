/* Nákup: položky seskupené podle nejlevnějšího obchodu, dialog s cenami. */
import {$,esc,uid,kc} from '../util.js';
import {S,save} from '../store.js';
import {best} from '../model.js';
import {on,onSubmit} from '../ui.js';

function view(){
  const g={};let save_=0;
  S.items.forEach(it=>{const b=best(it,S.stores),k=b?b.id:'none';(g[k]=g[k]||[]).push({it,b})});
  const order=[...S.stores.map(s=>s.id),'none'].filter(k=>g[k]);
  const row=({it,b})=>`<div class="row ${it.done?'done':''}">
    <input type="checkbox" data-a="chk" data-i="${it.id}" ${it.done?'checked':''} aria-label="Koupeno">
    <span class="t">${esc(it.n)}${it.q>1?' × '+it.q:''}</span>
    <span class="pr">${b?kc(b.pr*it.q):''}</span>
    <button class="ghost" data-a="price" data-i="${it.id}">Upravit</button>
    <button class="del" data-a="rm" data-i="${it.id}" aria-label="Smazat">✕</button></div>`;
  const cards=order.map(k=>{
    const list=g[k].sort((a,b)=>a.it.done-b.it.done),st=S.stores.find(s=>s.id===k);
    const tot=list.filter(x=>!x.it.done&&x.b).reduce((s,x)=>s+x.b.pr*x.it.q,0);
    list.filter(x=>!x.it.done&&x.b).forEach(x=>save_+=(x.b.max-x.b.pr)*x.it.q);
    return `<section class="card ${st?'best':''}"><h3>${st?esc(st.n):'Bez ceny'}<small>${st?kc(tot):'doplňte ceny u položek'}</small></h3>${list.map(row).join('')}</section>`;
  }).join('');
  const open=S.items.filter(i=>!i.done).length;
  return `<form class="add" id="fa"><input id="ni" placeholder="Co koupit?" required autocomplete="off"><input id="nq" type="number" min="1" value="1" style="width:64px" aria-label="Počet"><button class="btn">Přidat</button></form>
  ${S.items.length?`<p class="sum">Zbývá koupit: ${open}${save_>0?' · úspora oproti nejdražšímu obchodu: '+kc(save_):''}</p>${cards}
  ${S.items.some(i=>i.done)?'<button class="ghost" data-a="clear">Smazat koupené</button>':''}`
  :'<p class="empty">Seznam je prázdný. Přidejte položku a u každé vyplňte ceny v obchodech – aplikace ji zařadí k tomu nejlevnějšímu.</p>'}`;
}

onSubmit('fa',()=>{S.items.push({id:uid(),n:$('#ni').value.trim(),q:Math.max(1,+$('#nq').value||1),p:{},done:false});save();$('#ni').focus()});
on('chk',(b,i)=>{const it=S.items.find(x=>x.id===i);if(it){it.done=b.checked;save()}});
on('rm',(b,i)=>{S.items=S.items.filter(x=>x.id!==i);save()});
on('clear',()=>{S.items=S.items.filter(x=>!x.done);save()});

/* dialog s názvem, počtem a cenami; položka se při zavření hledá znovu podle ID,
   protože synchronizace mezitím mohla objekt nahradit */
let curId=null;
on('price',(b,i)=>{
  const it=S.items.find(x=>x.id===i);if(!it)return;curId=i;
  $('#pf').innerHTML=`<h3>Upravit položku</h3>
<label class="f">Název<input name="_n" required value="${esc(it.n)}" autocomplete="off"></label>
<label>Počet<input name="_q" type="number" min="1" inputmode="numeric" value="${esc(it.q||1)}"></label>
<p class="sum" style="margin-top:12px">Cena za kus nebo balení v Kč</p>`+S.stores.map(s=>`<label>${esc(s.n)}<input name="${esc(s.id)}" type="number" step="0.01" min="0" inputmode="decimal" value="${it.p&&it.p[s.id]||''}"></label>`).join('')+'<div class="acts"><button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>';
  $('#dlg').returnValue='';   /* zavření Escem / gestem zpět nic neuloží */
  $('#dlg').showModal();
});
$('#dlg').addEventListener('close',()=>{
  const it=curId&&S.items.find(x=>x.id===curId);curId=null;
  if($('#dlg').returnValue!=='ok'||!it)return;
  const F=new FormData($('#pf'));
  it.n=String(F.get('_n')||'').trim()||it.n;it.q=Math.max(1,+F.get('_q')||1);
  it.p={};F.forEach((v,k)=>{if(k[0]!=='_'&&+v>0)it.p[k]=+v});save();
});

export default {id:'shop',label:'Nákup',icon:'🛒',view,tile:{o:1,h:'Nákup',sm:c=>c.open?c.open+' k nakoupení':'Seznam je prázdný'}};
