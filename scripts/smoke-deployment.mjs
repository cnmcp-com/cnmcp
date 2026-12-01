import assert from 'node:assert/strict';
const origin=new URL(process.argv[2]||process.env.CNMCP_SMOKE_ORIGIN);
assert.equal(origin.protocol,'https:');
async function response(path,options={}){return fetch(new URL(path,origin),{...options,signal:AbortSignal.timeout(20000)});}
async function get(path){const r=await response(path);assert.equal(r.status,200,path);return r.json();}
const status=await get('/health');assert.equal(status.version,'3.0');assert.equal(status.domains,8);
const taxonomy=await get('/api/v1/taxonomy');assert.equal(taxonomy.nodes.length,48);assert.equal(taxonomy.domain_nodes.length,48);
for(const domain of taxonomy.domains)assert.ok(taxonomy.domain_nodes.some(pair=>pair.domain_id===domain.id&&pair.node_id===domain.id+'-tutorials'));
assert.deepEqual(taxonomy.domains.map(d=>d.id),['agents','coding','image','video','audio','knowledge','models','applications']);
for(const path of ['/','/domains','/domain/agents','/node/mcp','/topics','/resources','/search?q=MCP','/publish','/publish-resource','/me','/guide','/login']){const r=await response(path);assert.equal(r.status,200,path);const html=await r.text();assert.match(html,/id="cnmcp-page"/,path);assert.ok(!html.includes('原型预览'));const assets=[...html.matchAll(/(?:href|src)="(\/assets\/[^" ]+)"/g)].map(m=>m[1]);assert.equal(assets.length,2);for(const path of assets){const a=await response(path);assert.equal(a.status,200,path);assert.match(a.headers.get('cache-control'),/immutable/);}}
const resources=await get('/api/v1/resources?domain=agents&node=mcp');assert.ok(resources.items.length);const resource=await get('/api/v1/resources/'+resources.items[0].id);assert.ok(resource.node_ids.includes('mcp'));assert.ok(resource.sources.length);assert.ok(Array.isArray(resource.star_history));
const found=await get('/api/v1/search?kind=resource&query=MCP');assert.ok(found.resources.some(r=>r.node_ids.includes('mcp')));
assert.equal((await response('/api/v1/me')).status,401);assert.equal((await response('/admin')).status,404);assert.equal((await response('/assets/missing.js')).status,404);
const oauth=await response('/auth/github/start',{redirect:'manual'});assert.equal(oauth.status,302);assert.equal(new URL(oauth.headers.get('location')).hostname,'github.com');
console.log('CNMCP 3.0 production smoke checks passed at',origin.origin);
