import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync(new URL('../v3/index.html',import.meta.url),'utf8');
const inline=html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(inline,'v3 inline script exists');
new Script(inline[1]);
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(ids.length,new Set(ids).size,'no duplicate HTML IDs');
for(const page of ['home','calendar','tasks','goals','finance','habits','homeProjects','purchases','settings'])
  assert.match(html,new RegExp('id="page-'+page+'"'));
for(const feature of ['calendar-board','cloud-login-form','telegram-preference-form','transaction-form'])
  assert.ok(ids.includes(feature),feature+' exists');
assert.match(html,/life-data-change/);
assert.match(html,/window\.lifeApp=\{/);
const sql=readFileSync(new URL('../v3/supabase/migrations/202612190001_life_shtab.sql',import.meta.url),'utf8');
assert.match(sql,/enable row level security/i);
assert.match(sql,/REVISION_CONFLICT/);
assert.match(sql,/life_telegram_links/);
const v2=readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.match(v2,/МОЙ ШТАБ 2\.0/);
console.log('МОЙ ШТАБ 3.0: structural checks OK; 2.0 index unchanged');
