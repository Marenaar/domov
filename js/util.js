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
