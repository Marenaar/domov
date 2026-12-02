/* Převod mezi stavem S a řádky tabulky records v Supabase. Čistá logika, testy v tests/.
   known = {id: m}: verze záznamu, o které víme, že ji server má (stáhli jsme ji nebo ji odeslali).
   Odesílá se jen to, co je místně novější než known. */
import {COLS,merge} from './model.js';

const NAMES='meta:names',G=o=>'g:'+o;

/* řádky k odeslání: změněné záznamy, nové náhrobky, jména a vlastní události z Googlu */
export function outgoing(S,known){
  const rows=[],newer=(id,m)=>!(id in known)||m>known[id];
  COLS.forEach(c=>S[c].forEach(r=>{const m=r.m||0;if(newer(r.id,m))rows.push({id:r.id,coll:c,data:r,m,deleted:false})}));
  for(const id in S.del)if(newer(id,S.del[id]))rows.push({id,coll:'',data:null,m:S.del[id],deleted:true});
  if(S.namesM&&newer(NAMES,S.namesM))rows.push({id:NAMES,coll:'meta',data:S.names,m:S.namesM,deleted:false});
  ['a','b'].forEach(o=>{const g=S.g[o];if(g&&g.at&&newer(G(o),g.at))rows.push({id:G(o),coll:'g',data:g,m:g.at,deleted:false})});
  return rows;
}

/* po úspěšném odeslání si zapamatujeme, co server má */
export function markSent(rows,known){rows.forEach(r=>{known[r.id]=Math.max(known[r.id]||0,r.m)});return known}

/* stažené řádky sloučí do S stejnými pravidly jako dřív gist (novější vyhrává) */
export function applyRows(S,rows,known,now=Date.now()){
  const R={del:{},g:{}};COLS.forEach(c=>R[c]=[]);
  for(const x of rows){
    known[x.id]=Math.max(known[x.id]||0,x.m);
    if(x.deleted){R.del[x.id]=x.m;continue}
    if(x.id===NAMES){if(x.data&&x.m>(S.namesM||0)){S.names={...S.names,...x.data};S.namesM=x.m}continue}
    if(x.coll==='g'){const o=x.id.slice(2);if(o==='a'||o==='b')R.g[o]=x.data;continue}
    if(R[x.coll]&&x.data)R[x.coll].push({...x.data,id:x.id,m:x.m});
  }
  merge(S,R,now);
  return S;
}
