import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
const assets={};for(const [path,name,type] of [['/','index.html','text/html; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],['/app.js','app.js','text/javascript; charset=utf-8'],['/ocr/cardvestra-ocr.mjs','ocr/cardvestra-ocr.mjs','text/javascript; charset=utf-8']]){assets[path]={type,body:await readFile(new URL('../public/'+name,import.meta.url),'utf8')};}
await writeFile(new URL('../src/assets.mjs',import.meta.url),'export const assets = '+JSON.stringify(assets)+';\n');
// Preserve the ESM module graph for the worker build.
const names=['games','catalog','cardmarket','social','payments','alerts','reviews','jobs','ocr-assets','assets','worker'];
await mkdir(new URL('../dist/server',import.meta.url),{recursive:true});for(const name of names)await cp(new URL('../src/'+name+'.mjs',import.meta.url),new URL('../dist/server/'+name+'.mjs',import.meta.url));await writeFile(new URL('../dist/server/index.js',import.meta.url),"export { default } from './worker.mjs';\n");
await mkdir(new URL('../dist/.openai',import.meta.url),{recursive:true});await cp(new URL('../.openai/hosting.json',import.meta.url),new URL('../dist/.openai/hosting.json',import.meta.url));
await writeFile(new URL('../dist/server/wrangler.json',import.meta.url),JSON.stringify({name:'cardvestra',main:'index.js',compatibility_date:'2026-01-01',d1_databases:[{binding:'DB',database_name:'cardvestra',database_id:'00000000-0000-4000-8000-000000000000'}],r2_buckets:[{binding:'BUCKET',bucket_name:'cardvestra-photos'}]},null,2));
