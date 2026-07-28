'use strict';
const {spawnSync}=require('child_process'),path=require('path');
const args=process.argv.slice(2),root=path.resolve(__dirname,'..');
const prepare=spawnSync(process.execPath,['scripts/profile-cli.js','build-config','--profile','miami-trailer'],{cwd:root,stdio:'inherit'});
if(prepare.status!==0)process.exit(prepare.status==null?1:prepare.status);
const requestedModes=['--dev','--release','--installed'].filter(x=>args.includes(x));
if(requestedModes.length!==1){console.error(`Exactly one launch mode is required; received: ${requestedModes.join(', ')||'none'}`);process.exit(2)}
const mode=requestedModes[0];
const commandArgs=['scripts/tauri-cdp-smoke.js',...(mode?[mode]:[]),'--guided',...(args.includes('--customer-trailer')?['--customer-trailer']:[]),...(args.includes('--equipment')?['--equipment']:[]),...(args.includes('--pricing-review')?['--pricing-review']:[]),...(args.includes('--templates')?['--templates']:[]),...(args.includes('--technical-rules')?['--technical-rules']:[]),...(args.includes('--technical-capacity')?['--technical-capacity']:[])];
const result=spawnSync(process.execPath,commandArgs,{cwd:root,stdio:'inherit',env:{...process.env,SMOKE_PROFILE:'1',SMOKE_EXPECTED_PROFILE:'miami-trailer',SMOKE_EXPECTED_PRODUCT:'Miami Food Trailer Quote',SMOKE_EXPECTED_DATABASE:'miami-trailer-quote.sqlite3',SMOKE_EXPECTED_PREFIX:'MIA'}});
process.exit(result.status==null?1:result.status);
