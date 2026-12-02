/* Převod řádků surovin z receptu na položky nákupního seznamu. Čistá logika, testy v tests/. */
export const nz=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
export const lines=s=>String(s||'').split('\n').map(x=>x.replace(/^[\s\-–•*·]+/,'').trim()).filter(Boolean);

/* „500 g mouky“ → {n:'mouky (500 g)', q:1, base:'mouky'}; „2 vejce“ → {n:'vejce', q:2} */
const UNITS='ks|kus[uůy]?|g|dkg|kg|ml|dl|l|lží?c[eiy]?|lžičk[ay]|lžiček|čl|pl|hrn(?:ek|ky|ků)|bal(?:ení)?|plát(?:ek|ky|ků)|strouž(?:ek|ky|ků)|špetk[ay]|svaz(?:ek|ky)|konzerv[ay]|plechovk[ay]';
const QRE=new RegExp('^(\\d+(?:[.,]\\d+)?|\\d+/\\d+|½|¼)\\s*('+UNITS+')?\\.?\\s+(.+)$','i');
export function parseIng(l){
  const m=l.match(QRE);if(!m)return{n:l,q:1,base:l};
  const num=m[1],u=(m[2]||'').toLowerCase(),rest=m[3].trim();
  if((!u||/^(ks|kus)/.test(u))&&/^\d+$/.test(num))return{n:rest,q:Math.max(1,+num),base:rest};
  return{n:rest+' ('+num+(u?' '+u:'')+')',q:1,base:rest};
}
/* hrubé porovnání českých tvarů: mouka/mouky/mouku → „mou“ */
export const stem=s=>nz(s).replace(/\(.*?\)/g,'').replace(/[^a-z0-9 ]/g,' ').trim().split(/\s+/).map(w=>w.length>4?w.slice(0,-2):w.length>3?w.slice(0,-1):w).join(' ');

/* vybrané řádky surovin → nové položky; co už na seznamu je (nekoupené), se přeskočí */
export function toShopping(picked,items,mkId){
  const have=new Set(items.filter(x=>!x.done).map(x=>stem(x.n))),out=[];
  picked.forEach(l=>{const P=parseIng(l),k=stem(P.base);if(k&&!have.has(k)){have.add(k);out.push({id:mkId(),n:P.n,q:P.q,p:{},done:false})}});
  return out;
}
