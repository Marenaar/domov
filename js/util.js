/* Drobné pomocné funkce bez vazby na stav aplikace. */
export const $=s=>document.querySelector(s);
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const uid=()=>Math.random().toString(36).slice(2,9);
export const okUrl=u=>/^https?:\/\//i.test(u||'');
export const href=u=>okUrl(u)?esc(u):'#';
export const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
export const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
export const lsJSON=k=>{try{return JSON.parse(lsGet(k))}catch(e){return null}};
export const p2=n=>String(n).padStart(2,'0');
export const key=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
export const kc=n=>(Math.round(n*100)/100).toLocaleString('cs-CZ')+' Kč';
export const MON=['Leden','Únor','Březen','Duben','Květen','Červen','Červenec','Srpen','Září','Říjen','Listopad','Prosinec'];
/* cena z pole formuláře: „49,90“, „49.9“, „49,90 Kč“ → 49.9; prázdné → 0; nesmysl → NaN */
export const parsePrice=v=>{const s=String(v??'').replace(/\s|kč/gi,'').replace(',','.');if(!s)return 0;const n=Number(s);return Number.isFinite(n)&&n>=0?Math.round(n*100)/100:NaN};
export const fmtNum=n=>n?(n%1?n.toFixed(2):String(n)).replace('.',','):'';
/* technickou chybu převede na větu pro člověka; původní text patří do „Podrobností“ */
export const isNet=m=>/fetch|network|load failed|dynamically imported|timed? ?out|offline|ECONN|abort/i.test(String(m||''));
export const human=m=>isNet(m)?'Server je teď nedostupný':'Něco se nepovedlo';
