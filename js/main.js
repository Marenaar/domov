/* Vstupní bod: poskládá záložky v pořadí navigace, vykreslí a spustí synchronizaci.
   Nová záložka = nový soubor v js/views/ s default exportem {id,label,icon,view,tile?} a řádek níže. */
import {TABS,render} from './ui.js';
import {startSync} from './sync.js';
import './google.js';
import home from './views/home.js';
import shop from './views/shop.js';
import cal from './views/calendar.js';
import tasks from './views/tasks.js';
import recipes from './views/recipes.js';
import stores from './views/stores.js';
import settings from './views/settings.js';

TABS.push(home,shop,cal,tasks,recipes,stores,settings);
startSync();
render();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
