/* Úkoly: seznam s přiřazenou osobou, odškrtávání a úprava v dialogu. */
import {$,esc,uid} from '../util.js';
import {S,save,who} from '../store.js';
import {on,onSubmit,openDlg,removeUndo,whoOpts} from '../ui.js';
import {ic} from '../icons.js';

export const taskRow=t=>`<div class="row${t.done?' done':''}"><label class="chk"><input type="checkbox" data-a="tchk" data-i="${t.id}" ${t.done?'checked':''}><span class="t">${esc(t.n)}</span></label><span class="tag w-${t.w}">${esc(who(t.w))}</span><button class="edit icon" data-a="tedit" data-i="${t.id}" aria-label="Upravit: ${esc(t.n)}">${ic('pen')}</button></div>`;

function view(){
  const l=[...S.tasks].sort((a,b)=>a.done-b.done);
  return `<form class="add" id="ft"><input id="tt" class="main" placeholder="Co je potřeba udělat?" aria-label="Nový úkol" required autocomplete="off" enterkeyhint="done">
  <div class="opts"><label class="mini">Kdo<select id="tw">${whoOpts('ab',who)}</select></label></div>
  <button class="btn">Přidat</button></form>
  ${l.length?`<section class="card">${l.map(taskRow).join('')}</section>`:'<p class="empty">Žádné úkoly. Napište, co je potřeba, a vyberte, kdo to udělá.</p>'}`;
}

onSubmit('ft',()=>{S.tasks.push({id:uid(),n:$('#tt').value.trim(),w:$('#tw').value,done:false});save();$('#tt').focus()});
on('tchk',(b,i)=>{const t=S.tasks.find(x=>x.id===i);if(t){t.done=b.checked;save()}});
on('tedit',(b,i)=>{
  const t=S.tasks.find(x=>x.id===i);if(!t)return;
  openDlg(`<h2 tabindex="-1" autofocus>Upravit úkol</h2>
<label class="f">Úkol<input name="n" required value="${esc(t.n)}" autocomplete="off"></label>
<label class="f">Kdo<select name="w">${whoOpts(t.w,who)}</select></label>
<div class="acts"><button class="danger" value="del" formnovalidate>Smazat</button><span class="sp"></span><button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>`,
  (rv,F)=>{
    const t=S.tasks.find(x=>x.id===i);if(!t)return;
    if(rv==='del')return removeUndo('tasks',[i],'Smazáno: '+t.n);
    if(rv!=='ok')return;
    t.n=String(F.get('n')||'').trim()||t.n;t.w=F.get('w')||t.w;save();
  });
});

export default {id:'tasks',label:'Úkoly',icon:'tasks',view};
