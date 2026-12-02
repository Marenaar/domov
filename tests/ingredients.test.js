import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseIng,stem,lines,toShopping} from '../js/ingredients.js';

test('parseIng: kusy jdou do počtu, jednotky do názvu', ()=>{
  assert.deepEqual(parseIng('2 vejce'),{n:'vejce',q:2,base:'vejce'});
  assert.deepEqual(parseIng('500 g mouky'),{n:'mouky (500 g)',q:1,base:'mouky'});
  assert.deepEqual(parseIng('3 ks cibule'),{n:'cibule',q:3,base:'cibule'});
  assert.deepEqual(parseIng('1,5 l mléka'),{n:'mléka (1,5 l)',q:1,base:'mléka'});
  assert.deepEqual(parseIng('sůl'),{n:'sůl',q:1,base:'sůl'});
});

test('stem sjednotí pády', ()=>{
  assert.equal(stem('mouka'),stem('mouky'));
  assert.equal(stem('Mouku (500 g)'),stem('mouka'));
});

test('lines odstraní odrážky a prázdné řádky', ()=>{
  assert.deepEqual(lines('- 2 vejce\n\n• sůl \n'),['2 vejce','sůl']);
});

test('toShopping nepřidá, co už na seznamu je', ()=>{
  let n=0;const id=()=>'id'+(n++);
  const out=toShopping(['500 g mouky','2 vejce','vejce'],[{n:'mouka',done:false},{n:'mléko',done:true}],id);
  assert.deepEqual(out.map(x=>[x.n,x.q]),[['vejce',2]]);
});
