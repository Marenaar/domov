/* Vstupní bod: poskládá záložky v pořadí navigace, vykreslí a spustí synchronizaci.
   Nová záložka = nový soubor v js/views/ s default exportem {id,label,icon,view,nav?} a řádek níže; icon je název z js/icons.js. */
import {TABS,render} from './ui.js';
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
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
