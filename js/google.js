/* Import z Google Kalendáře (jen čtení) přes Google Identity Services.
   Události se ukládají pod osobu, které zařízení patří (CFG.me), do S.g[osoba]. */
import {key,p2,human} from './util.js';
import {S,CFG,save} from './store.js';
import {toast,on,go} from './ui.js';
import {GOOGLE_CLIENT_ID} from './config.js';

/* Client ID: hodnota z Nastavení na tomto zařízení, jinak výchozí z config.js */
export const gcid=()=>CFG.gcid||GOOGLE_CLIENT_ID;

function gAuth(){return new Promise((ok,no)=>{
  if(!window.google||!google.accounts)return no(new Error('skript Google se nenačetl'));
  google.accounts.oauth2.initTokenClient({client_id:gcid(),scope:'https://www.googleapis.com/auth/calendar.readonly',
    callback:r=>r.access_token?ok(r.access_token):no(new Error(r.error||'odmítnuto')),
    error_callback:e=>no(new Error(e.type||'chyba'))}).requestAccessToken();
})}

/* celodenní vícedenní události se rozdělí po dnech (max. 31) */
export function toLocal(e){
  if(e.status==='cancelled'||!e.start)return[];
  const n=e.summary||'(bez názvu)',out=[];
  if(e.start.date){const d=new Date(e.start.date+'T12:00'),end=new Date(e.end.date+'T12:00');for(let i=0;d<end&&i<31;i++,d.setDate(d.getDate()+1))out.push({d:key(d),n})}
  else{const st=new Date(e.start.dateTime);out.push({d:key(st),t:p2(st.getHours())+':'+p2(st.getMinutes()),n})}
  return out;
}

export async function gImport(){
  if(!gcid()){toast('Import kalendáře ještě není nastavený – viz Nastavení › Google kalendář');go('set');return}
  try{
    toast('Načítám Google kalendář…');
    const tk=await gAuth(),H={Authorization:'Bearer '+tk};
    const g=async u=>{const r=await fetch('https://www.googleapis.com/calendar/v3/'+u,{headers:H});if(!r.ok)throw new Error(r.status);return r.json()};
    const now=new Date(),a=new Date(now.getFullYear(),now.getMonth()-1,1),b=new Date(now.getFullYear(),now.getMonth()+4,1),out=[];
    const cl=(await g('users/me/calendarList')).items.filter(c=>c.selected);
    for(const c of cl){
      /* stránkování: bez nextPageToken by se ztratilo vše nad 250 událostí */
      const items=[];let pt='';
      for(let pg=0;pg<20;pg++){
        const j=await g('calendars/'+encodeURIComponent(c.id)+'/events?singleEvents=true&maxResults=250&timeMin='+encodeURIComponent(a.toISOString())+'&timeMax='+encodeURIComponent(b.toISOString())+(pt?'&pageToken='+encodeURIComponent(pt):''));
        items.push(...(j.items||[]));pt=j.nextPageToken;if(!pt)break;
      }
      items.forEach(e=>out.push(...toLocal(e)));
    }
    S.g[CFG.me||'a']={at:Date.now(),ev:out};save();
    toast('Google kalendář načten: '+out.length+' událostí');
  }catch(e){
    const m=String(e.message||'');
    toast(/odmítnuto|popup_closed|access_denied/i.test(m)?'Přístup ke kalendáři nebyl povolen':/401|403/.test(m)?'Google odmítl přístup – zkuste to znovu':human(m)+' – kalendář se nenačetl');
  }
}
on('gsync',()=>gImport());
