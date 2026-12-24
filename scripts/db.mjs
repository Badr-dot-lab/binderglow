import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
export function connect(file=':memory:'){
 const raw=new DatabaseSync(file);raw.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY);');
 for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(s=>s.endsWith('.sql')).sort()){if(!raw.prepare('SELECT name FROM migrations WHERE name=?').get(name)){raw.exec('BEGIN IMMEDIATE');try{raw.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));raw.prepare('INSERT INTO migrations VALUES(?)').run(name);raw.exec('COMMIT');}catch(e){raw.exec('ROLLBACK');throw e;}}}
 class St{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new St(this.sql,args);}first(){return raw.prepare(this.sql).get(...this.args)||null;}all(){return {results:raw.prepare(this.sql).all(...this.args)};}run(){let r=raw.prepare(this.sql).run(...this.args);return {meta:{changes:Number(r.changes)}};}}
 return {raw,prepare:sql=>new St(sql),batch(st){raw.exec('BEGIN IMMEDIATE');try{const res=st.map(s=>s.run());raw.exec('COMMIT');return res;}catch(e){raw.exec('ROLLBACK');throw e;}},close:()=>raw.close()};
}
