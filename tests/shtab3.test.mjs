import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Script} from 'node:vm';
const file=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

const html=file('v3/index.html');
const inline=html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(inline,'v3 inline script exists');
new Script(inline[1]);
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(ids.length,new Set(ids).size,'no duplicate HTML IDs');
for(const page of ['home','calendar','tasks','goals','finance','habits','homeProjects','purchases','settings'])
  assert.match(html,new RegExp('id="page-'+page+'"'));
for(const feature of ['calendar-board','cloud-login-form','telegram-preference-form','transaction-form','budget-form','budget-breakdown','event-form','event-date','event-list'])
  assert.ok(ids.includes(feature),feature+' exists');
assert.match(html,/life-data-change/);
assert.match(html,/window\.lifeApp=\{/);
assert.match(html,/\.\/enhancements\.js/);
for(const match of inline[1].matchAll(/(?:q|clear|renderTaskList|li)\("([^"]+)"\)/g)){
  assert.ok(ids.includes(match[1]),'inline references missing #'+match[1]);
}
const scripts=['calendar.js','cloud-ui.js','telegram-ui.js','enhancements.js'];
for(const name of scripts){
  const source=file('v3/'+name);
  for(const match of source.matchAll(/\$\('([^']+)'\)/g)){
    assert.ok(ids.includes(match[1]),name+' references missing element #'+match[1]);
  }
}
const personalLife=file('v3/personal-life.js');
const scheduleTimePattern=personalLife.match(/validTime=(.+?)\\.test\\(start\\)/)?.[1];
assert.ok(scheduleTimePattern,'recurring schedule validates the selected time');
const scheduleTime=new RegExp(scheduleTimePattern.slice(1,-1));
assert.equal(scheduleTime.test('09:30'),true,'valid time is accepted');
assert.equal(scheduleTime.test('23:59'),true,'latest valid time is accepted');
assert.equal(scheduleTime.test('29:70'),false,'invalid time is rejected');
assert.equal(scheduleTime.test('9:30'),false,'time must use two-digit hours');
assert.match(personalLife,/!validTime/,'invalid time is rejected before saving');
assert.ok(personalLife.includes("$('routine-category').dispatchEvent(new Event('change'"),'routine reset refreshes the custom category control');
const sw=file('v3/sw.js');
for(const name of scripts)assert.ok(sw.includes(name),'SW caches '+name);
const sql=file('v3/supabase/migrations/202612190001_life_shtab.sql');
assert.match(sql,/enable row level security/i);
assert.match(sql,/REVISION_CONFLICT/);
assert.match(sql,/life_telegram_links/);
const root=file('index.html');
assert.match(root,/МОЙ ШТАБ 3\.0/);
assert.match(root,/\.\/v3\//,'root redirects to v3');
const legacy=file('index-v2.html');
assert.match(legacy,/МОЙ ШТАБ 2\.0/);
const manifest=JSON.parse(file('v3/manifest.json'));
assert.match(manifest.name,/3\.0/);
for(const asset of ['index.html','calendar.js','enhancements.js','cloud-ui.js','telegram-ui.js','manifest.json','sw.js'])
  assert.ok(existsSync(new URL('../v3/'+asset,import.meta.url)),asset+' exists');
console.log('МОЙ ШТАБ 3.0: release structure, script references and legacy snapshot validated');
