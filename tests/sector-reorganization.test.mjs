import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
test('one visible menu per sector, with buying and travel separately', () => {
  const modules = src('lib/modules.ts');
  const keys = Array.from(modules.matchAll(/\{ key: "([^"]+)"/g), x => x[1]);
  for (const key of ['estudos','saude','selfcare','compras','viagens','metas']) assert.ok(keys.includes(key), key);
  for (const key of ['vestibulares','alimentacao','agua','academia','escrita','consultas','trabalho','metricas']) assert.ok(!keys.includes(key), key);
});
test('full modules are composed below existing content in the assigned order', () => {
  for (const [path, names] of [
    ['estudos', ['<EstudosContent','<VestibularesContent','<ConsultationSection']],
    ['saude', ['<HealthDashboard','<AcademiaContent','<ProgressPhotos','<AlimentacaoContent','<AguaContent','<HealthAgenda','<ConsultationSection','<CorpoTab']],
    ['self-care',['<SelfCareContent','<WritingContent','<ConsultationSection']],
  ]) {
    const body = src('app/'+path+'/page.tsx');
    let previous = -1;
    for (const name of names) { const index = body.indexOf(name); assert.ok(index > previous, name); previous = index; }
  }
});
test('consultation groups partition all existing personas exactly once', () => {
  const pages = ['estudos','saude','self-care'].map(x => src('app/'+x+'/page.tsx')).join('\n');
  const scopes = [...pages.matchAll(/personas=\{\[([^\]]+)\]\}/g)].flatMap(m => [...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]));
  assert.deepEqual(scopes.sort(), ['Psicólogo','Nutricionista','Personal','Dermatologista','Mentor de Estudos'].sort());
  assert.match(src('app/consultas/consultation-section.tsx'), /consultas-\$\{personaId\}/);
});
test('shopping and trips retain their existing independent storage paths', () => {
  const shop = src('app/compras/page.tsx'), travel = src('app/viagens/page.tsx');
  assert.match(shop, /compras-shopping-list/);
  assert.doesNotMatch(shop, /compras-trips/);
  assert.match(travel, /compras-trips/);
  assert.doesNotMatch(travel, /compras-shopping-list/);
});
test('old bookmarks redirect to the relevant new sections', () => {
  for (const [route, target] of Object.entries({vestibulares:'/estudos#vestibulares',alimentacao:'/saude#alimentacao',agua:'/saude#agua',academia:'/saude#academia',escrita:'/self-care#escrita',consultas:'/saude#consultas-saude'})) assert.ok(src('app/'+route+'/page.tsx').includes('redirect("'+target+'")'));
});

test('retired metrics overview remains accessible by direct bookmark without deleting data', () => { assert.match(src('app/metricas/page.tsx'), /export default function MetricasPage/); assert.doesNotMatch(src('lib/modules.ts'), /href: "\/metricas"/); });
