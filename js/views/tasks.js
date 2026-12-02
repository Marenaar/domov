/* Úkoly: seznam s přiřazenou osobou a odškrtáváním. */
import {$,esc,uid} from '../util.js';
import {S,save,who} from '../store.js';
import {on,onSubmit} from '../ui.js';

function view(){
  const l=[...S.tasks].sort((a,b)=>a.done-b.done);
  return `<form class="add" id="ft"><input id="tt" placeholder="Co je potřeba udělat?" required autocomplete="off"><select id="tw"><option value="ab">${esc(who('ab'))}</option><option value="a">${esc(S.names.a)}</option><option value="b">${esc(S.names.b)}</option></select><button class="btn">Přidat</button></form>
  ${l.length?`<div class="card">${l.map(t=>`<div class="row ${t.done?'done':''}"><input type="checkbox" data-a="tchk" data-i="${t.id}" ${t.done?'checked':''} aria-label="Hotovo"><span class="t">${esc(t.n)}</span><span class="tag w-${t.w}">${esc(who(t.w))}</span><button class="del" data-a="rmt" data-i="${t.id}" aria-label="Smazat">✕</button></div>`).join('')}</div>`:'<p class="empty">Žádné úkoly.</p>'}`;
}

onSubmit('ft',()=>{S.tasks.push({id:uid(),n:$('#tt').value.trim(),w:$('#tw').value,done:false});save();$('#tt').focus()});
on('tchk',(b,i)=>{const t=S.tasks.find(x=>x.id===i);if(t){t.done=b.checked;save()}});
on('rmt',(b,i)=>{S.tasks=S.tasks.filter(x=>x.id!==i);save()});

export default {id:'tasks',label:'Úkoly',icon:'✅',view,tile:{o:2,h:'Úkoly',sm:c=>c.tk?c.tk+' otevřených':'Vše hotovo'}};
