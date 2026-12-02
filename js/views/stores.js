/* Obchody: odkazy, Kupi.cz, přidávání a mazání obchodů. */
import {$,esc,uid,okUrl,href} from '../util.js';
import {S,save} from '../store.js';
import {on,onSubmit} from '../ui.js';

function view(){
  return `<div class="links">${S.stores.map(s=>`<a href="${href(s.u)}" target="_blank" rel="noopener">${esc(s.n)}<small>${esc(s.u.replace(/^https?:\/\//,''))}</small></a>`).join('')}</div>
  <h2>Ceny a letáky</h2><div class="links"><a href="https://www.kupi.cz" target="_blank" rel="noopener">Kupi.cz<small>akční letáky všech obchodů</small></a></div>
  <h2>Upravit obchody</h2>
  <div class="card">${S.stores.map(s=>`<div class="row"><span class="t">${esc(s.n)}</span><button class="del" data-a="rms" data-i="${s.id}" aria-label="Smazat">✕</button></div>`).join('')}</div>
  <form class="add" id="fs" style="flex-wrap:wrap"><input id="sn" placeholder="Název" required><input id="su" type="url" placeholder="https://…" required><button class="btn">Přidat obchod</button></form>`;
}

on('rms',(b,i)=>{S.stores=S.stores.filter(x=>x.id!==i);save()});
onSubmit('fs',()=>{
  const u=$('#su').value.trim();
  if(!okUrl(u)){alert('Adresa obchodu musí začínat https://');return}
  S.stores.push({id:uid(),n:$('#sn').value.trim(),u});save();
});

export default {id:'stores',label:'Obchody',icon:'🏬',view,tile:{o:5,h:'Obchody',sm:()=>S.stores.length+' odkazů'}};
