/* Co je nového: načte CHANGELOG.md (je i v mezipaměti pro offline) a převede ho na HTML.
   Po aktualizaci aplikace jednou upozorní a nabídne přehled změn. */
import {esc,lsGet,lsSet} from './util.js';

let text=null;
export async function loadChangelog(){
  if(text===null){try{const r=await fetch('CHANGELOG.md');text=r.ok?await r.text():''}catch(e){text=''}}
  return text;
}
/* jen to, co CHANGELOG.md používá: „## verze“ a odrážky „- …“ */
export function parse(md){
  const out=[];let cur=null;
  for(const l of String(md||'').split('\n')){
    const h=l.match(/^##\s+(.+)/),li=l.match(/^-\s+(.+)/);
    if(h){cur={v:h[1].split('·')[0].trim(),title:h[1].trim(),items:[]};out.push(cur)}
    else if(li&&cur)cur.items.push(li[1].trim());
  }
  return out;
}
export const toHTML=(list,max=3)=>list.slice(0,max).map(x=>`<h3>${esc(x.title)}</h3><ul>${x.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`).join('');

/* poslední verze, kterou tohle zařízení vidělo; při změně vrátí novou verzi.
   Úplně nová instalace (bez dat) nic nehlásí; stávající uživatel bez záznamu verze ano. */
export async function newVersion(){
  const v=(parse(await loadChangelog())[0]||{}).v;if(!v)return null;
  const seen=lsGet('domov-ver');lsSet('domov-ver',v);
  return (seen?seen!==v:!!lsGet('domov'))?v:null;
}
