import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const root=path.resolve(new URL('../',import.meta.url).pathname);let failed=false;
for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.js')&&f!=='supabase.js')){const r=spawnSync(process.execPath,['--check',path.join(root,file)],{encoding:'utf8'});if(r.status){failed=true;console.error(file,r.stderr)}}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)){const file=m[1].split('?')[0];if(/^(https?:|data:)/.test(file))continue;if(!fs.existsSync(path.join(root,file))){failed=true;console.error('Missing asset:',file)}}
for(const file of fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.mjs')&&f!=='preview-roles.mjs').sort()){const r=spawnSync(process.execPath,[path.join(root,'tests',file)],{encoding:'utf8'});console.log((r.status?'FAIL ':'PASS ')+file);if(r.status){failed=true;console.error(r.stdout,r.stderr)}}
process.exitCode=failed?1:0;
