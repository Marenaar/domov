/* Obchody (karta v Nastavení): odkazy, Kupi.cz, přidávání a mazání obchodů s možností vrátit. */
import {$,esc,uid,okUrl,href} from '../util.js';
import {S,save} from '../store.js';
import {on,onSubmit,removeUndo} from '../ui.js';
import {ic} from '../icons.js';

export function storesCard(){
  return `<section class="card"><h2>Obchody</h2>
  <p class="sum">Podle cen v těchto obchodech se řadí nákupní seznam. Akční ceny najdete na <a href="https://www.kupi.cz" target="_blank" rel="noopener">Kupi.cz</a>.</p>
  ${S.stores.map(s=>`<div class="row"><a class="t" href="${href(s.u)}" target="_blank" rel="noopener">${esc(s.n)}<small>${esc(s.u.replace(/^https?:\/\//,''))}</small></a><button class="edit icon del" data-a="rms" data-i="${s.id}" aria-label="Smazat obchod ${esc(s.n)}">${ic('x')}</button></div>`).join('')}
  <form class="add" id="fs"><input id="sn" class="main" placeholder="Nový obchod" aria-label="Název obchodu" required autocomplete="off">
  <div class="opts"><label class="mini wide">Web<input id="su" type="url" inputmode="url" placeholder="https://…" required pattern="https?://.+" title="Adresa musí začínat https://"></label></div>
  <button class="btn">Přidat</button></form></section>`;
}

on('rms',(b,i)=>{
  const s=S.stores.find(x=>x.id===i);if(!s)return;
  const n=S.items.filter(it=>it.p&&it.p[i]>0).length;
  removeUndo('stores',[i],'Smazáno: '+s.n+(n?` (ceny u ${n} položek se přestanou počítat)`:''));
});
onSubmit('fs',()=>{
  const u=$('#su').value.trim();
  if(!okUrl(u)){$('#su').setCustomValidity('Adresa musí začínat https://');$('#su').reportValidity();$('#su').setCustomValidity('');return}
  S.stores.push({id:uid(),n:$('#sn').value.trim(),u});save();
});
