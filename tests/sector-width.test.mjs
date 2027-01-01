import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = p => readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('wide shell applies to ordinary sectors without changing login or routine',()=>{
 const s=source('components/layout/app-frame.tsx');
 assert.match(s,/if \(pathname === "\/login"\) return <main>/);
 assert.match(s,/fullRoutine \? "sb-main min-h-0 flex-1 overflow-hidden" : "sb-main sb-main-wide/);
});
test('width rules are limited to exterior sector containers',()=>{
 const css=source('app/globals.css');
 assert.match(css,/\.sb-main-wide > :is\(div, section, article\):not\(\.max-w-sm\)/);
 assert.match(css,/\.sb-sector-stack > \.sb-sector-section > :is\(div, section, article\):not\(\.max-w-3xl\)/);
 assert.match(css,/max-width: none;/);
 for(const route of ['estudos','saude','self-care'])assert.match(source('app/'+route+'/page.tsx'),/sb-sector-stack/);
});
