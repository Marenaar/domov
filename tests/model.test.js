import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize,makeSnap,stamp,merge,prune,fp,fromBackup,allEvents,best,TOMB,remember,again,findHist,HIST_MAX} from '../js/model.js';

const base=()=>normalize({stores:[{id:'s1',n:'A',u:'https://a.cz'}],items:[],events:[],tasks:[],recipes:[],names:{a:'On',b:'Ona'},updated:0});

test('normalize doplní chybějící kolekce a výchozí obchody', ()=>{
  const S=normalize({items:[{id:'x',n:'mléko'}]});
  assert.equal(S.stores.length,8);
  assert.deepEqual(S.recipes,[]);
  assert.deepEqual(S.del,{});
  assert.equal(S.names.b,'Osoba 2');
  assert.deepEqual(S.hist,[]);
});

test('stamp orazítkuje jen změněné záznamy a smazané uloží jako náhrobek', ()=>{
  const S=base();S.items.push({id:'i1',n:'chléb'},{id:'i2',n:'máslo'});
  let snap=makeSnap(S);
  snap=stamp(S,snap,1000);   // bez změny se nic neorazítkuje
  assert.equal(S.items[0].m,undefined);
  S.items[0].n='chleba';
  snap=stamp(S,snap,2000);
  assert.equal(S.items[0].m,2000);
  assert.equal(S.items[1].m,undefined);
  S.items=S.items.filter(x=>x.id!=='i2');
  stamp(S,snap,3000);
  assert.equal(S.del.i2,3000);
});

test('merge: novější záznam vyhrává, náhrobek maže starší záznam', ()=>{
  const now=10_000;
  const S=base();S.items=[{id:'a',n:'staré',m:100},{id:'b',n:'zůstane',m:100}];
  const R={items:[{id:'a',n:'nové',m:200},{id:'c',n:'vzdálené',m:150}],del:{b:120}};
  merge(S,R,now);
  const by=Object.fromEntries(S.items.map(x=>[x.id,x.n]));
  assert.deepEqual(by,{a:'nové',c:'vzdálené'});
  assert.equal(S.del.b,120);
});

test('merge: záznam upravený po smazání se vrátí', ()=>{
  const S=base();S.items=[{id:'a',n:'upraveno',m:300}];
  merge(S,{items:[],del:{a:200}},1000);
  assert.equal(S.items.length,1);
});

test('merge: jména podle updated, Google podle at', ()=>{
  const S=base();S.updated=50;S.g={a:{at:10,ev:[]}};
  merge(S,{names:{a:'X',b:'Y'},updated:60,g:{a:{at:5,ev:[1]},b:{at:7,ev:[2]}}},1000);
  assert.deepEqual(S.names,{a:'X',b:'Y'});
  assert.equal(S.g.a.at,10);
  assert.equal(S.g.b.at,7);
  assert.equal(S.updated,60);
});

test('merge je idempotentní a fp se po sloučení shoduje', ()=>{
  const S=base();S.items=[{id:'a',n:'x',m:1}];
  const R=structuredClone(S);R.items.push({id:'b',n:'y',m:2});
  merge(S,R,1000);
  assert.equal(fp(S),fp(R));
  const before=JSON.stringify(S);merge(S,R,1000);
  assert.equal(JSON.stringify(S),before);
});

test('prune zahodí náhrobky starší než 90 dní', ()=>{
  const now=TOMB*2;
  assert.deepEqual(prune({old:now-TOMB-1,new:now-1},now),{new:now-1});
});

test('fromBackup označí chybějící záznamy jako smazané', ()=>{
  const S=base();S.items=[{id:'a',n:'x'},{id:'b',n:'y'}];
  const snap=makeSnap(S);
  const D=fromBackup({stores:S.stores,items:[{id:'a',n:'x'}]},S,snap,500);
  assert.equal(D.items[0].m,500);
  assert.equal(D.del.b,500);
  assert.equal(D.del.a,undefined);
  assert.throws(()=>fromBackup({foo:1},S,snap));
});

test('allEvents: stejná událost v obou Google kalendářích je společná', ()=>{
  const S=base();S.events=[{id:'e1',d:'2026-12-02',n:'Vlastní',w:'a'}];
  S.g={a:{at:1,ev:[{d:'2026-12-03',n:'Večeře',t:'18:00'}]},b:{at:1,ev:[{d:'2026-12-03',n:'Večeře',t:'18:00'},{d:'2026-12-04',n:'Jen B'}]}};
  const ev=allEvents(S);
  assert.equal(ev.length,3);
  assert.equal(ev.find(e=>e.n==='Večeře').w,'ab');
  assert.equal(ev.find(e=>e.n==='Jen B').w,'b');
});

test('best vybere nejlevnější existující obchod', ()=>{
  const st=[{id:'x'},{id:'y'}];
  assert.deepEqual(best({p:{x:30,y:20,smazany:5}},st),{id:'y',pr:20,max:30});
  assert.equal(best({p:{}},st),null);
});

test('normalize nahradí stará výchozí jména vztažená k zařízení', ()=>{
  const S=normalize({names:{a:'Já',b:'Manželka'}});
  assert.deepEqual(S.names,{a:'Osoba 1',b:'Osoba 2'});
  assert.deepEqual(normalize({names:{a:'Martin',b:'Jana'}}).names,{a:'Martin',b:'Jana'});
});

test('historie: remember sjednotí stejný název a nepřepíše známé ceny prázdnými', ()=>{
  const S=normalize(null);
  remember(S,{n:'Mléko polotučné',q:2,p:{lidl:21.9}},100);
  remember(S,{n:'mléko  POLOTUČNÉ',q:1,p:{}},200);
  assert.equal(S.hist.length,1);
  assert.equal(S.hist[0].at,200);
  assert.deepEqual(S.hist[0].p,{lidl:21.9});
  assert.equal(findHist(S,'Mleko polotucne').n,'mléko  POLOTUČNÉ');
});

test('historie: again vynechá, co už je na seznamu, a drží limit', ()=>{
  const S=normalize(null);
  for(let i=0;i<HIST_MAX+5;i++)remember(S,{n:'věc '+i,p:{}},i);
  assert.equal(S.hist.length,HIST_MAX);
  S.items=[{id:'x',n:'věc '+(HIST_MAX+4),done:false}];
  const a=again(S,3);
  assert.deepEqual(a.map(h=>h.n),['věc '+(HIST_MAX+3),'věc '+(HIST_MAX+2),'věc '+(HIST_MAX+1)]);
});
