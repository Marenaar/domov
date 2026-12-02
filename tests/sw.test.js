import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

/* každý soubor aplikace musí být v seznamu service workeru, jinak offline režim spadne */
test('sw.js ukládá všechny soubory z js/ a css/', ()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  const walk=d=>readdirSync(new URL('../'+d,import.meta.url),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
  for(const f of [...walk('js'),...walk('css')])assert.ok(sw.includes("'"+f+"'"),f+' chybí v SHELL v sw.js');
});
