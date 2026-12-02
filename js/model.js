/* Čistá logika stavu: výchozí data, časová razítka, náhrobky a slučování.
   Nesahá na DOM ani localStorage, takže ji lze testovat v Node (viz tests/). */

/* synchronizované kolekce záznamů {id, m (čas poslední změny), ...} */
export const COLS=['stores','items','events','tasks','recipes','hist'];

export const DEF={stores:[
 {id:'albert',n:'Albert',u:'https://www.albert.cz'},{id:'lidl',n:'Lidl',u:'https://www.lidl.cz'},
 {id:'kaufland',n:'Kaufland',u:'https://www.kaufland.cz'},{id:'billa',n:'Billa',u:'https://www.billa.cz'},
 {id:'penny',n:'Penny',u:'https://www.penny.cz'},{id:'tesco',n:'Tesco',u:'https://nakup.itesco.cz'},
 {id:'rohlik',n:'Rohlík.cz',u:'https://www.rohlik.cz'},{id:'globus',n:'Globus',u:'https://www.globus.cz'}],
 items:[],events:[],tasks:[],recipes:[],hist:[],names:{a:'Osoba 1',b:'Osoba 2'},updated:0};

/* dřívější výchozí jména byla vztažená k zařízení („Já“ na jejím telefonu znamenalo jeho) – nahradí se neutrálními */
const LEGACY={a:'Já',b:'Manželka'};

/* doplní chybějící části stavu (starší zálohy, první spuštění) */
export function normalize(S){
  S=S||structuredClone(DEF);
  COLS.forEach(c=>{if(!Array.isArray(S[c]))S[c]=c==='stores'?structuredClone(DEF.stores):[]});
  S.del=S.del||{};S.g=S.g||{};S.names={...DEF.names,...S.names};S.updated=S.updated||0;
  ['a','b'].forEach(o=>{if(S.names[o]===LEGACY[o])S.names[o]=DEF.names[o]});
  return S;
}

/* náhrobky smazaných záznamů se po 90 dnech zahodí */
export const TOMB=90*864e5;
export function prune(D,now=Date.now()){const lim=now-TOMB;for(const k in D)if(D[k]<lim)delete D[k];return D}

/* otisk záznamu bez razítka – podle něj se pozná, že se záznam změnil */
export const sig=r=>JSON.stringify({...r,m:0});
export function makeSnap(S){const snap={};COLS.forEach(c=>(S[c]||[]).forEach(r=>snap[r.id]=sig(r)));return snap}

/* označí změněné záznamy časem now a smazané zapíše jako náhrobky; vrací nový snímek */
export function stamp(S,snap,now=Date.now()){
  const cur={};
  COLS.forEach(c=>S[c].forEach(r=>{cur[r.id]=1;if(snap[r.id]!==sig(r))r.m=now}));
  for(const id in snap)if(!cur[id])S.del[id]=now;
  prune(S.del,now);
  return makeSnap(S);
}

/* otisk stavu: liší-li se místní a vzdálený, je potřeba odeslat */
export const fp=X=>JSON.stringify([
  COLS.map(c=>(X[c]||[]).map(r=>r.id+':'+(r.m||0)).sort()),
  Object.entries(X.del||{}).map(e=>e.join(':')).sort(),
  X.names||null,['a','b'].map(o=>((X.g||{})[o]||{}).at||0)]);

/* sloučí vzdálený stav R do S: u každého záznamu vyhrává novější, náhrobek vyhrává nad stejně starým záznamem */
export function merge(S,R,now=Date.now()){
  const D={...S.del};for(const k in R.del||{})D[k]=Math.max(D[k]||0,R.del[k]);
  prune(D,now);
  COLS.forEach(c=>{
    const m={};[...(S[c]||[]),...(R[c]||[])].forEach(r=>{if(!m[r.id]||(r.m||0)>(m[r.id].m||0))m[r.id]=r});
    S[c]=Object.values(m).filter(r=>!(D[r.id]&&D[r.id]>=(r.m||0)));
  });
  S.del=D;
  if((R.updated||0)>S.updated&&R.names)S.names=R.names;
  const G=R.g||{};['a','b'].forEach(o=>{if(((G[o]||{}).at||0)>((S.g[o]||{}).at||0))S.g[o]=G[o]});
  S.updated=Math.max(S.updated,R.updated||0);
  return S;
}

/* stav ze zálohy: vše dostane nové razítko, co v záloze není, se označí jako smazané */
export function fromBackup(D,S,snap,now=Date.now()){
  if(!D||!Array.isArray(D.items)||!Array.isArray(D.stores))throw new Error('neplatná záloha');
  const keep=new Set();
  COLS.forEach(c=>(D[c]=Array.isArray(D[c])?D[c]:[]).forEach(x=>{x.m=now;keep.add(x.id)}));
  D.del={...S.del};for(const id in snap)if(!keep.has(id))D.del[id]=now;
  for(const id of keep)delete D.del[id];
  D.names={...DEF.names,...D.names};D.g=D.g||S.g||{};
  return normalize(D);
}

/* události z Googlu (oba kalendáře) + vlastní; shodné v obou kalendářích jsou společné */
export function allEvents(S){
  const m={},out=S.events.map(e=>({...e}));
  ['a','b'].forEach(o=>((S.g[o]||{}).ev||[]).forEach(e=>{
    const k=e.d+'|'+(e.t||'')+'|'+e.n;
    if(m[k])m[k].w='ab';else{m[k]={...e,w:o,g:1,id:'g'+k};out.push(m[k])}
  }));
  return out;
}

/* nejlevnější obchod pro položku (jen obchody, které existují) */
export function best(it,stores){
  const e=Object.entries(it.p||{}).filter(([k,v])=>v>0&&stores.some(s=>s.id===k)).sort((a,b)=>a[1]-b[1]);
  return e.length?{id:e[0][0],pr:e[0][1],max:e[e.length-1][1]}:null;
}

/* ---------- historie nákupů: co jsme už kupovali a za kolik ----------
   Záznam {id:'h-<název>', n, q, p:{obchod:cena}, at}. Jedna položka = jeden záznam podle názvu,
   takže se oba telefony sejdou na stejném ID. Drží se nejvýš HIST_MAX naposledy použitých. */
export const HIST_MAX=150;
const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const histId=n=>'h-'+fold(n).slice(0,90);
export const findHist=(S,n)=>S.hist.find(h=>h.id===histId(n));

/* zapamatuje si položku (název, počet, ceny); prázdné ceny nepřepíšou známé */
export function remember(S,it,now=Date.now()){
  if(!fold(it.n))return S;
  const id=histId(it.n),h=S.hist.find(x=>x.id===id),p=it.p&&Object.keys(it.p).length?{...it.p}:(h&&h.p)||{};
  const rec={id,n:it.n,q:it.q||1,p,at:now};
  if(h)Object.assign(h,rec);else S.hist.push(rec);
  if(S.hist.length>HIST_MAX)S.hist=S.hist.sort((a,b)=>b.at-a.at).slice(0,HIST_MAX);
  return S;
}

/* návrhy „Koupit znovu“: naposledy kupované, které teď na seznamu nejsou */
export function again(S,max=8){
  const on=new Set(S.items.filter(i=>!i.done).map(i=>histId(i.n)));
  return [...S.hist].filter(h=>!on.has(h.id)).sort((a,b)=>b.at-a.at).slice(0,max);
}
