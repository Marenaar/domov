/* Doplněk pro Domov: mobilní/tabletový vzhled + záložka Recepty.
   Načítá se až po hlavním skriptu v index.html (viz řádek před </body>).
   Do hlavní aplikace se zapojuje jen přes COLS, TABS, TILES a IC;
   první vykreslení a synchronizaci spouští index.html po DOMContentLoaded. */
(function(){
const nz=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const lines=s=>String(s||'').split('\n').map(x=>x.replace(/^[\s\-–•*·]+/,'').trim()).filter(Boolean);
const por=n=>n+(n<5?' porce':' porcí');
const OPEN=new Set();let rid=null,tt,RQ='';

/* „500 g mouky“ → {n:'mouky (500 g)', q:1, base:'mouky'}; „2 vejce“ → {n:'vejce', q:2} */
const UNITS='ks|kus[uůy]?|g|dkg|kg|ml|dl|l|lží?c[eiy]?|lžičk[ay]|lžiček|čl|pl|hrn(?:ek|ky|ků)|bal(?:ení)?|plát(?:ek|ky|ků)|strouž(?:ek|ky|ků)|špetk[ay]|svaz(?:ek|ky)|konzerv[ay]|plechovk[ay]';
const QRE=new RegExp('^(\\d+(?:[.,]\\d+)?|\\d+/\\d+|½|¼)\\s*('+UNITS+')?\\.?\\s+(.+)$','i');
function parseIng(l){
  const m=l.match(QRE);if(!m)return{n:l,q:1,base:l};
  const num=m[1],u=(m[2]||'').toLowerCase(),rest=m[3].trim();
  if((!u||/^(ks|kus)/.test(u))&&/^\d+$/.test(num))return{n:rest,q:Math.max(1,+num),base:rest};
  return{n:rest+' ('+num+(u?' '+u:'')+')',q:1,base:rest};
}
/* hrubé porovnání českých tvarů: mouka/mouky/mouku → „mou“ */
const stem=s=>nz(s).replace(/\(.*?\)/g,'').replace(/[^a-z0-9 ]/g,' ').trim().split(/\s+/).map(w=>w.length>4?w.slice(0,-2):w.length>3?w.slice(0,-1):w).join(' ');

/* ---------- meta a styly ---------- */
const vp=document.querySelector('meta[name=viewport]');
if(vp&&!/viewport-fit/.test(vp.content))vp.content+=',viewport-fit=cover';
[['(prefers-color-scheme: light)','#edf1ee'],['(prefers-color-scheme: dark)','#121917']].forEach(([m,c])=>{
  const e=document.createElement('meta');e.name='theme-color';e.content=c;e.media=m;document.head.appendChild(e)});

const css=document.createElement('style');
css.textContent=`
:root{--w:760px}
@media(min-width:900px){:root{--w:960px}}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
*{-webkit-tap-highlight-color:transparent}
body{touch-action:manipulation}
[hidden]{display:none!important}
.t,.rec,.card h3{overflow-wrap:anywhere}
header{padding:calc(8px + env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 8px max(14px,env(safe-area-inset-left))}
.top{max-width:var(--w)}
#st{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%}
main{max-width:var(--w);padding:14px max(14px,env(safe-area-inset-right)) calc(84px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
/* spodní lišta na telefonu */
nav{position:fixed;left:0;right:0;bottom:0;z-index:6;max-width:none;margin:0;gap:0;overflow:visible;background:var(--card);border-top:1px solid var(--line);padding:4px max(4px,env(safe-area-inset-right)) calc(4px + env(safe-area-inset-bottom)) max(4px,env(safe-area-inset-left))}
nav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;flex:1 1 0;min-width:0;min-height:50px;padding:4px 0;border:0;border-radius:10px;font-size:.64rem;overflow-wrap:normal}
nav button .ni{font-size:1.3rem;line-height:1}
nav button.on{color:var(--pri);background:color-mix(in srgb,var(--pri) 14%,transparent)}
/* dotykové cíle */
input,select,textarea{min-height:44px}
textarea{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 10px;width:100%;resize:vertical}
input[type=checkbox]{width:24px;height:24px;min-height:0;flex:none}
.btn{min-height:44px;padding:8px 16px}
.ghost{min-height:40px;padding:6px 12px}
.del{min-width:40px;min-height:40px}
.row{padding:4px 0}
form.add{flex-wrap:wrap}
form.add input:first-child{flex:1 1 150px}
.day{min-height:42px}
dialog{width:calc(100% - 24px);max-height:calc(100dvh - 24px);overflow:auto}
dialog::backdrop{background:rgba(0,0,0,.45)}
#rd{max-width:560px}
.tile{min-height:130px}
/* recepty */
.rbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.rbar input{flex:1 1 180px}
.rec summary{display:block;cursor:pointer;list-style:none;position:relative;padding-right:28px;min-height:44px}
.rec summary::-webkit-details-marker{display:none}
.rec summary::after{content:'▾';position:absolute;right:2px;top:6px;color:var(--mut)}
.rec[open] summary::after{content:'▴'}
.rec summary strong{display:block;font-size:1.05rem}
.rec summary small{display:block;color:var(--mut)}
.rec h4{margin:14px 0 4px;font-size:.9rem;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.rec ol{padding-left:22px;margin:0}.rec ol li{margin:8px 0}
.ing{display:flex;align-items:center;gap:10px;min-height:40px;cursor:pointer}
.racts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:10px;border-top:1px solid var(--line)}
.rec .btn{margin-top:8px}
.rec a{color:var(--pri)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#toast{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(10px);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:99px;font-size:.9rem;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:20;max-width:90%;text-align:center}
#toast.on{opacity:1;transform:translateX(-50%)}
.cards{display:block}
/* tablet a větší */
@media(min-width:560px){.tile.big{grid-column:span 3}}
@media(min-width:700px){
  header{padding-bottom:0}
  nav{position:static;max-width:var(--w);margin:6px auto 0;padding:0;border:0;background:none;overflow-x:auto}
  nav button{flex-direction:row;gap:6px;font-size:1rem;min-height:46px;border-radius:0;background:none;border-bottom:3px solid transparent}
  nav button.on{background:none;border-bottom-color:var(--pri)}
  main{padding-bottom:28px}
  .day{aspect-ratio:auto;height:72px}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;align-items:start}
  .cards .card{margin:0}
  #toast{bottom:24px}
}`;
document.head.appendChild(css);

document.body.insertAdjacentHTML('beforeend','<dialog id="rd"><form method="dialog" id="rf"></form></dialog><div id="toast" role="status" aria-live="polite"></div>');
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200)}

/* ---------- data: recepty se synchronizují jako ostatní seznamy ---------- */
COLS.push('recipes');
S.recipes=S.recipes||[];
mkSnap();

/* ---------- navigace a úvod ---------- */
IC.rec='🍲';
const before=(arr,f,x)=>{const i=arr.findIndex(f);arr.splice(i<0?arr.length:i,0,x)};
before(TILES,x=>x.t==='stores',{t:'rec',h:'Recepty',sm:()=>S.recipes.length?S.recipes.length+' uloženo':'Zatím žádné'});
before(TABS,t=>t[0]==='stores',['rec','Recepty',recipes]);

/* ---------- pohled Recepty ---------- */
function card(r){
  const meta=[r.t?r.t+' min':'',r.s?por(r.s):''].filter(Boolean).join(' · ');
  const L=lines(r.ing),St=lines(r.st).map(x=>x.replace(/^\d+[.)]\s*/,''));
  return `<details class="card rec" data-rid="${r.id}" data-s="${esc(nz(r.n+' '+r.ing))}"${OPEN.has(r.id)?' open':''}>
<summary><strong>${r.fav?'★ ':''}${esc(r.n)}</strong>${meta?`<small>${meta}</small>`:''}</summary>
${L.length?`<h4>Suroviny</h4>${L.map((x,k)=>`<label class="ing"><input type="checkbox" checked data-k="${k}"><span>${esc(x)}</span></label>`).join('')}<button class="btn" data-a="rtl" data-i="${r.id}">Přidat vybrané na nákup</button>`:''}
${St.length?`<h4>Postup</h4><ol>${St.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}
${/^https?:\/\//i.test(r.u||'')?`<p><a href="${esc(r.u)}" target="_blank" rel="noopener">Zdroj receptu</a></p>`:''}
<div class="racts"><button class="ghost" data-a="rfav" data-i="${r.id}">${r.fav?'★ Oblíbený':'☆ Oblíbený'}</button><button class="ghost" data-a="redit" data-i="${r.id}">Upravit</button><button class="ghost" data-a="rdel" data-i="${r.id}">Smazat</button></div></details>`;
}
function recipes(){
  const l=[...S.recipes].sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||a.n.localeCompare(b.n,'cs'));
  const q=nz(RQ.trim());
  return `<div class="rbar"><input id="rq" type="search" placeholder="Hledat recept nebo surovinu…" autocomplete="off" enterkeyhint="search" value="${esc(RQ)}" aria-label="Hledat recept"><button class="btn" data-a="rnew">+ Nový recept</button></div>`
    +(l.length?`<div class="cards" id="rl">${l.map(card).map((h,k)=>q&&!nz(l[k].n+' '+l[k].ing).includes(q)?h.replace('<details ','<details hidden '):h).join('')}</div>`
    :'<p class="empty">Zatím žádné recepty. Přidejte první a suroviny pak jedním klepnutím pošlete na nákupní seznam.</p>');
}

function rdlg(r){
  rid=r?r.id:null;const v=r||{};
  $('#rf').innerHTML=`<h3>${r?'Upravit recept':'Nový recept'}</h3>
<label class="f">Název<input name="n" required value="${esc(v.n||'')}" autocomplete="off"></label>
<div class="two"><label class="f">Porce<input name="s" type="number" min="1" inputmode="numeric" value="${esc(v.s||'')}"></label><label class="f">Čas (min)<input name="t" type="number" min="1" inputmode="numeric" value="${esc(v.t||'')}"></label></div>
<label class="f">Suroviny (jedna na řádek)<textarea name="ing" rows="6" placeholder="500 g mouky&#10;2 vejce">${esc(v.ing||'')}</textarea></label>
<label class="f">Postup (jeden krok na řádek)<textarea name="st" rows="6">${esc(v.st||'')}</textarea></label>
<label class="f">Odkaz na zdroj (nepovinné)<input name="u" type="url" inputmode="url" placeholder="https://…" value="${esc(v.u||'')}"></label>
<div class="acts"><button class="ghost" value="x" formnovalidate>Zrušit</button><button class="btn" value="ok">Uložit</button></div>`;
  $('#rd').returnValue='';$('#rd').showModal();
}
$('#rd').addEventListener('close',()=>{
  if($('#rd').returnValue!=='ok')return;
  const f=Object.fromEntries(new FormData($('#rf')));
  const d={n:(f.n||'').trim(),s:+f.s||0,t:+f.t||0,ing:(f.ing||'').trim(),st:(f.st||'').trim(),u:(f.u||'').trim()};
  if(!d.n)return;
  const r=rid&&S.recipes.find(x=>x.id===rid);
  if(r)Object.assign(r,d);else S.recipes.push({id:uid(),fav:false,...d});
  save();
});

/* ---------- události ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,i=b.dataset.i;
  if(a==='rnew')rdlg();
  else if(a==='redit')rdlg(S.recipes.find(x=>x.id===i));
  else if(a==='rdel'){if(confirm('Smazat tento recept?')){S.recipes=S.recipes.filter(x=>x.id!==i);OPEN.delete(i);save()}}
  else if(a==='rfav'){const r=S.recipes.find(x=>x.id===i);r.fav=!r.fav;save()}
  else if(a==='rtl'){
    const r=S.recipes.find(x=>x.id===i),L=lines(r.ing);
    const pick=[...b.closest('details').querySelectorAll('input[data-k]:checked')].map(x=>L[+x.dataset.k]).filter(Boolean);
    if(!pick.length){toast('Nic není zaškrtnuto');return}
    const have=new Set(S.items.filter(x=>!x.done).map(x=>stem(x.n)));let n=0;
    pick.forEach(l=>{const P=parseIng(l),k=stem(P.base);if(k&&!have.has(k)){have.add(k);S.items.push({id:uid(),n:P.n,q:P.q,p:{},done:false});n++}});
    if(n)save();
    toast(n===pick.length?'Na nákupní seznam přidáno: '+n:n?'Přidáno: '+n+', zbytek už na seznamu je':'Vše už na seznamu je');
  }
});
document.addEventListener('toggle',e=>{
  const d=e.target;if(d.dataset&&d.dataset.rid)d.open?OPEN.add(d.dataset.rid):OPEN.delete(d.dataset.rid);
},true);
document.addEventListener('input',e=>{
  if(e.target.id!=='rq')return;
  RQ=e.target.value;const q=nz(RQ.trim());
  document.querySelectorAll('#rl .rec').forEach(d=>d.hidden=!!q&&!d.dataset.s.includes(q));
});

/* přejetím prstu doleva/doprava se v kalendáři mění měsíc */
let sx=null,sy=0;
document.addEventListener('touchstart',e=>{if(e.target.closest('.cal')){sx=e.touches[0].clientX;sy=e.touches[0].clientY}else sx=null},{passive:true});
document.addEventListener('touchend',e=>{
  if(sx===null)return;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;sx=null;
  if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy)){
    const b=document.querySelector('[data-a=mon][data-d="'+(dx<0?1:-1)+'"]');if(b)b.click();
  }
},{passive:true});
})();
