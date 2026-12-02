/* Stav aplikace v prohlížeči: objekt S (data) a CFG (nastavení tohoto zařízení).
   Ostatní moduly čtou S přímo (živá vazba ES modulu); měnit ho celý smí jen replaceState().
   Po každé změně se volá save(): orazítkuje změny, uloží do localStorage, překreslí a dá vědět synchronizaci. */
import {lsJSON,lsSet} from './util.js';
import {normalize,makeSnap,stamp} from './model.js';

export let S=normalize(lsJSON('domov'));
export let CFG=lsJSON('domov-cfg')||{token:'',gist:''};
let snap=makeSnap(S);

/* háčky, které nastaví ui.js (render) a synchronizace (touched, changed) */
export const hooks={render(){},touched(){},changed(){}};

export const getSnap=()=>snap;
export function resnap(){snap=makeSnap(S)}
export function persist(touch=true){
  if(touch){snap=stamp(S,snap);S.updated=Date.now();hooks.touched()}
  lsSet('domov',JSON.stringify(S));
}
export function save(){persist();hooks.render();hooks.changed()}
export function saveCfg(){lsSet('domov-cfg',JSON.stringify(CFG))}
export function setCfg(c){CFG=c;saveCfg()}
/* nahradí celý stav (obnova ze zálohy); snímek se bere z nového stavu */
export function replaceState(D){S=D;resnap()}

export const who=w=>w==='ab'?S.names.a+' + '+S.names.b:S.names[w];
