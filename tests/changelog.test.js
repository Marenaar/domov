import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

/* changelog.js sahá na localStorage jen ve funkcích, parse je čistá */
const {parse}=await import('../js/changelog.js');

test('CHANGELOG.md: nejnovější verze nahoře, každá má aspoň jednu odrážku', ()=>{
  const L=parse(readFileSync(new URL('../CHANGELOG.md',import.meta.url),'utf8'));
  assert.ok(L.length>=1);
  L.forEach(x=>assert.ok(x.items.length,x.title+' nemá žádnou změnu'));
  const num=v=>v.split('.').map(Number);
  for(let i=1;i<L.length;i++){const [a,b]=[num(L[i-1].v),num(L[i].v)];assert.ok(a[0]>b[0]||(a[0]===b[0]&&a[1]>b[1]),L[i-1].v+' má být novější než '+L[i].v)}
});
