/* Vstupní bod: poskládá záložky v pořadí navigace, vykreslí a spustí synchronizaci.
   Nová záložka = nový soubor v js/views/ s default exportem {id,label,icon,view,nav?} a řádek níže; icon je název z js/icons.js. */
import {TABS,render,go,toast} from './ui.js';
import {newVersion} from './changelog.js';
import {startSync} from './sync.js';
import './google.js';
import './refresh.js';
import home from './views/home.js';
import shop from './views/shop.js';
import cal from './views/calendar.js';
import tasks from './views/tasks.js';
import recipes from './views/recipes.js';
import './views/stores.js';
import settings from './views/settings.js';

TABS.push(home,shop,cal,tasks,recipes,settings);   /* Nastavení (nav:false) se otevírá ze záhlaví */
startSync();
render();
/* po aktualizaci jednou upozornit na novinky */
newVersion().then(v=>{if(v)toast('Aplikace je aktualizovaná na verzi '+v,()=>{go('set');setTimeout(()=>document.querySelector('#news')?.scrollIntoView({block:'start'}),400)},{label:'Co je nového',ms:10000})});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
