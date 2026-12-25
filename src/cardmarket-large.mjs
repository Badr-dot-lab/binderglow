// Bounded row-at-a-time reader for the large published Cardmarket downloads.
// Header and each object are parsed as JSON; no full dataset object is materialized.
const LIMIT=24*1024*1024, ROW_LIMIT=8192, HEADER_LIMIT=4096;
export async function scanCardmarketRows(body,key,visit,{capture=false}={}){
 const stream=body instanceof Uint8Array?new Response(body).body:body;
 const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,header='',row='',depth=0,quoted=false,escaped=false,phase='header',createdAt,count=0,comma=false;const bytes=capture?new Uint8Array(LIMIT):null;
 function consume(s){for(const c of s){
  if(phase==='header'){
   header+=c;if(header.length>HEADER_LIMIT)throw Error('Cardmarket header too large');
   if(c==='['){const re=new RegExp('^([\\s\\S]*),\\s*"'+key+'"\\s*:\\s*\\[$');const m=header.match(re);if(!m)throw Error('Cardmarket dataset header invalid');const h=JSON.parse(m[1]+'}');if(!Number.isFinite(Date.parse(h.createdAt)))throw Error('Cardmarket timestamp invalid');createdAt=h.createdAt;phase='rows';}continue;
  }
  if(phase==='end'){if(/\s/.test(c))continue;if(c!=='}')throw Error('Cardmarket dataset trailer invalid');phase='done';continue;}
  if(phase==='done'){if(!/\s/.test(c))throw Error('Cardmarket trailing data');continue;}
  if(!depth){if(/\s/.test(c))continue;if(c===','&&count&&!comma){comma=true;continue;}if(c===']'&&!comma){phase='end';continue;}if(c!=='{'||(count&&!comma))throw Error('Cardmarket array invalid');row='{';depth=1;comma=false;continue;}
  row+=c;if(row.length>ROW_LIMIT)throw Error('Cardmarket row too large');
  if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
  if(c==='"')quoted=true;else if(c==='{'||c==='[')depth++;else if(c==='}'||c===']')depth--;
  if(!depth){visit(JSON.parse(row),createdAt);count++;row='';}
 }}
 try{while(true){const {done,value}=await reader.read();if(done)break;if(size+value.byteLength>LIMIT)throw Error('Cardmarket dataset too large');if(bytes)bytes.set(value,size);size+=value.byteLength;consume(decoder.decode(value,{stream:true}));}consume(decoder.decode());if(phase!=='done'||!count)throw Error('Cardmarket dataset incomplete');return {createdAt,count,bytes:bytes?.subarray(0,size)};}catch(e){try{await reader.cancel();}catch{}throw e;}finally{reader.releaseLock();}
}
