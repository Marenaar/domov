import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../js/model.js';
import {outgoing,markSent,applyRows} from '../js/records.js';

const st=()=>normalize({stores:[{id:'s1',n:'A',u:'https://a.cz'}],items:[{id:'i1',n:'mléko',m:100}],events:[],tasks:[],recipes:[],del:{x:50},names:{a:'Já',b:'Ona'}});

test('outgoing: na začátku odešle vše včetně náhrobků', ()=>{
  const rows=outgoing(st(),{});
  assert.deepEqual(rows.map(r=>[r.id,r.coll,r.m,r.deleted]),[['s1','stores',0,false],['i1','items',100,false],['x','',50,true]]);
});

test('outgoing: po odeslání nic, po změně jen změněné', ()=>{
  const S=st(),known={};
  markSent(outgoing(S,known),known);
  assert.equal(outgoing(S,known).length,0);
  S.items[0].m=200;S.namesM=300;S.g.a={at:400,ev:[]};
  assert.deepEqual(outgoing(S,known).map(r=>r.id),['i1','meta:names','g:a']);
});

test('applyRows: novější ze serveru vyhrává, starší ne, náhrobek maže', ()=>{
  const S=st(),known={};
  S.items.push({id:'i2',n:'chléb',m:100});
  applyRows(S,[
    {id:'i1',coll:'items',data:{id:'i1',n:'mléko 2'},m:200,deleted:false},
    {id:'i2',coll:'items',data:null,m:150,deleted:true},
    {id:'s1',coll:'stores',data:{id:'s1',n:'starý'},m:0,deleted:false},
    {id:'r1',coll:'recipes',data:{id:'r1',n:'Palačinky'},m:10,deleted:false},
    {id:'meta:names',coll:'meta',data:{a:'Martin',b:'Jana'},m:500,deleted:false},
    {id:'g:b',coll:'g',data:{at:600,ev:[{d:'2026-12-24',n:'Štědrý den'}]},m:600,deleted:false},
    {id:'zzz',coll:'neznama',data:{id:'zzz'},m:1,deleted:false}],known,1000);
  assert.equal(S.items.find(i=>i.id==='i1').n,'mléko 2');
  assert.equal(S.items.find(i=>i.id==='i1').m,200);
  assert.equal(S.items.find(i=>i.id==='i2'),undefined);
  assert.equal(S.del.i2,150);
  assert.equal(S.stores[0].n,'A');
  assert.equal(S.recipes[0].n,'Palačinky');
  assert.deepEqual(S.names,{a:'Martin',b:'Jana'});
  assert.equal(S.namesM,500);
  assert.equal(S.g.b.ev.length,1);
  assert.equal(known.i1,200);
  // co přišlo ze serveru, se neodesílá zpět; místní novější ano
  const out=outgoing(S,known).map(r=>r.id);
  assert.ok(!out.includes('i1')&&!out.includes('i2')&&!out.includes('meta:names')&&!out.includes('g:b'));
  assert.ok(out.includes('x'));
});

test('applyRows: starší jména ze serveru nepřepíší místní', ()=>{
  const S=st();S.namesM=900;
  applyRows(S,[{id:'meta:names',coll:'meta',data:{a:'X',b:'Y'},m:500,deleted:false}],{},1000);
  assert.deepEqual(S.names,{a:'Já',b:'Ona'});
});
