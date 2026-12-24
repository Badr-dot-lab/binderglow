import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=await fs.readFile(new URL('../public/app.js',import.meta.url),'utf8');
const range=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const helper=range('  function ownPublicKey(candidate){','  async function copyText(value){')+
 range('  const b64=bytes=>','  function openKeyDb(){')+
 range('  async function backupKey(password','  function authSwitch(active){');
const context={crypto:globalThis.crypto,TextEncoder,TextDecoder,Uint8Array,btoa,atob,window:{isSecureContext:true},location:{origin:'https://test.binderglow.local'},console,Error,URL,JSON,Number,Math,Promise,setTimeout};
vm.createContext(context);
vm.runInContext(helper+';globalThis.helpers={makeIdentity,restoreIdentity,validateChallenge,assertIdentity,ownPublicKey,fingerprint,strictB64,isCanonical32,b64,useIdentity};',context);
const h=context.helpers,password='Only-Test-Password-12345';
const identity=await h.makeIdentity(password),fp=await h.assertIdentity(identity);
assert.equal(identity.privateKey.extractable,false);
assert.ok(h.isCanonical32(fp));
const bfile={size:JSON.stringify(identity.backup).length,text:async()=>JSON.stringify(identity.backup)};
const restored=await h.restoreIdentity(bfile,password);
assert.equal(await h.assertIdentity(restored),fp);assert.equal(restored.privateKey.extractable,false);
const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},restored.privateKey,new Uint8Array([5,4,3]));
const verify=await crypto.subtle.importKey('jwk',restored.publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},verify,signature,new Uint8Array([5,4,3])),true);
for(const [field,value] of [['iv','AA'],['salt','AA'],['ciphertext','AA'],['iterations',99999999]]){const bad={...identity.backup,[field]:value};await assert.rejects(h.restoreIdentity({size:100,text:async()=>JSON.stringify(bad)},password));}
await assert.rejects(h.restoreIdentity(bfile,'Wrong-Test-Password-123'));
const id=crypto.randomUUID(),random=h.b64(crypto.getRandomValues(new Uint8Array(32)));
const challenge=`BinderGlow authentication\nhttps://test.binderglow.local\nregister\n${id}\n${random}`;
h.validateChallenge(id,challenge,'register');
for(const broken of [challenge.replace('register','login'),challenge.replace('test.binderglow.local','different.example'),challenge+'\nEXTRA',challenge.replace(random,'nonsense')])assert.throws(()=>h.validateChallenge(id,broken,'register'));
const del=`BinderGlow account deletion - irreversible\nhttps://test.binderglow.local\n${fp}\n${id}\n${random}`;
h.validateChallenge(id,del,'delete',fp);assert.throws(()=>h.validateChallenge(id,del,'delete',h.b64(crypto.getRandomValues(new Uint8Array(32)))));
await assert.rejects(h.assertIdentity(restored,h.b64(crypto.getRandomValues(new Uint8Array(32)))));
const safe=h.ownPublicKey({...identity.publicKey,d:'private-never-copy',secret:'private-never-copy'});assert.deepEqual(Object.keys(safe),['kty','crv','x','y']);
let state={user:null},loggedOut=false,stored=false;
Object.assign(context,{state,keyPut:async v=>{assert.equal(v.privateKey.extractable,false);stored=true;},toast:()=>{},updateChrome:()=>{}});
context.api=async(path,method,payload)=>{
 if(path==='/api/auth/challenge')return {id,challenge};
 if(path==='/api/auth/verify'){
   const verified=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},verify,Buffer.from(payload.signature,'base64url'),new TextEncoder().encode(challenge));
   assert.ok(verified);assert.equal(payload.publicKey.d,undefined);return {user:{id:fp,handle:'testuser'}};
 }
 throw Error(path);
};
await h.useIdentity(restored,'register','');assert.equal(state.user.id,fp);assert.ok(stored);
context.api=async(path)=>path==='/api/auth/challenge'?{id,challenge}:path==='/api/auth/verify'?{user:{id:'wrong'}}:path==='/api/auth/logout'?(loggedOut=true,{}):Promise.reject(Error(path));
await assert.rejects(h.useIdentity(restored,'register',''));assert.ok(loggedOut);
console.log('PASS client crypto helpers: local nonextractable P-256 key, encrypted recovery, strict wrapper lengths, wrong passphrase rejection, wrong origin/action/nonce/account rejection, fingerprint consistency, no private coordinate copied.');
