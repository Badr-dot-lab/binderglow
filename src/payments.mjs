// Stripe API v1, pinned to published 2026-12-16.endive. No payment state from a browser redirect.
const VERSION='2026-12-16.endive', ROOT='https://api.stripe.com/v1', E=new TextEncoder(), D=new TextDecoder('utf-8',{fatal:true});
const now=()=>Math.floor(Date.now()/1000), changes=r=>r?.meta?.changes??r?.changes??0;
const isAcct=s=>typeof s==='string'&&/^acct_[A-Za-z0-9]{4,100}$/.test(s);
const isPI=s=>typeof s==='string'&&/^pi_[A-Za-z0-9]{4,200}$/.test(s);
const isCharge=s=>typeof s==='string'&&/^ch_[A-Za-z0-9]{4,200}$/.test(s);
const isSession=(s,mode)=>typeof s==='string'&&new RegExp('^cs_'+mode+'_[A-Za-z0-9]{4,200}$').test(s);
const isEvent=s=>typeof s==='string'&&/^evt_[A-Za-z0-9]{4,200}$/.test(s);
const refId=(v)=>typeof v==='string'?v:v?.id;
const live=c=>c.mode==='live';
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unb64(s){if(typeof s!=='string'||!/^[-_A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('encoding');const t=s.replace(/-/g,'+').replace(/_/g,'/').replace(/=+$/,'');return Uint8Array.from(atob(t.padEnd(Math.ceil(t.length/4)*4,'=')),x=>x.charCodeAt(0));}
function configuration(env){
 const mode=env.PAYMENTS_MODE,platform=env.PAYMENTS_PLATFORM_ACCOUNT_ID;
 let origin='',key=null;
 try { const u=new URL(env.PAYMENTS_PUBLIC_ORIGIN); if(u.protocol==='https:'&&u.origin===env.PAYMENTS_PUBLIC_ORIGIN&&!u.username&&!u.password)origin=u.origin; } catch {}
 try { key=unb64(env.PAYMENTS_ADDRESS_KEY);if(key.length!==32)key=null; } catch {}
 const fee=typeof env.PAYMENTS_FEE_BPS==='string'||typeof env.PAYMENTS_FEE_BPS==='number'?String(env.PAYMENTS_FEE_BPS):'', feeBps=Number(fee);
 const sk=env.STRIPE_SECRET_KEY,wh=env.STRIPE_WEBHOOK_SECRET;
 const configured=!!(origin&&key&&['test','live'].includes(mode)&&isAcct(platform)&&typeof sk==='string'&&new RegExp('^sk_'+mode+'_[A-Za-z0-9_]{8,500}$').test(sk)&&typeof wh==='string'&&/^whsec_[A-Za-z0-9_]{8,500}$/.test(wh)&&/^\d{1,4}$/.test(fee)&&feeBps<=1000&&env.PAYMENTS_COUNTRY==='DE'&&(mode!=='test'||env.PAYMENTS_TEST_ISOLATED==='true'));
 const enabled=configured&&env.PAYMENTS_ENABLED==='true';
 return {configured,enabled,mode:['test','live'].includes(mode)?mode:null,origin,platform,key,feeBps:configured?feeBps:0,sk,wh,reason:enabled?null:configured?'Neue Zahlungen sind deaktiviert.':'Zahlungsanbieter ist nicht vollständig konfiguriert.'};
}
async function stripe(c,env,ctx,path,fields=null,idempotency=null){
 // The only allowed upstream is the fixed official Stripe API. No request URLs or keys from clients.
 const h={'Authorization':'Bearer '+c.sk,'Stripe-Version':VERSION,'Accept':'application/json'};
 if(fields!==null)h['Content-Type']='application/x-www-form-urlencoded';
 if(idempotency)h['Idempotency-Key']=idempotency;
 const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),12000);
 let response,body;
 try {response=await ((c.mode==='test'&&env.PAYMENTS_TEST_ISOLATED==='true'&&typeof env.stripeFetcher==='function')?env.stripeFetcher:fetch)(ROOT+path,{method:fields===null?'GET':'POST',headers:h,body:fields===null?undefined:new URLSearchParams(Object.entries(fields).map(([k,v])=>[k,String(v)])),signal:ctl.signal,redirect:'error'});body=await response.json();} catch {ctx.fail(503,'Zahlungsanbieter nicht erreichbar. Kein erneuter Kauf erforderlich.');} finally {clearTimeout(timer);}
 if(!response?.ok||!body||typeof body!=='object'||body.error)ctx.fail(response?.status===429||response?.status>=500?503:409,'Stripe-Vorgang konnte nicht sicher bestätigt werden.');
 return body;
}
function ensureConfig(c,ctx,newPayment=false){if(!c.configured||newPayment&&!c.enabled)ctx.fail(503,c.reason||'Zahlungsanbieter ist deaktiviert.');}
function verifyOrigin(c,ctx,req){if(new URL(req.url).origin!==c.origin)ctx.fail(403,'Zahlungsursprung nicht konfiguriert.');}
function matchingOrder(c,ctx,o){if(o.mode!==c.mode||o.platform_account_id!==c.platform)ctx.fail(409,'Bestellung gehört zu einer anderen Zahlungsumgebung.');}
function stripeURL(ctx,v,host){let url;try{url=new URL(v);}catch{ctx.fail(502,'Stripe-Link ungültig.');}if(url.protocol!=='https:'||url.host!==host||url.username||url.password)ctx.fail(502,'Stripe-Link ungültig.');return url.href;}
function validAccount(acc,binding,c){return acc?.object==='account'&&isAcct(acc.id)&&acc.id!==c.platform&&(!binding.stripe_account_id||binding.stripe_account_id===acc.id)&&acc.country==='DE'&&acc.controller?.is_controller===true&&acc.controller?.stripe_dashboard?.type==='express'&&acc.controller?.fees?.payer==='application'&&acc.controller?.losses?.payments==='application'&&acc.metadata?.cardvestra_onboard===binding.attempt_id;}
function readyAccount(a){return a.charges_enabled===true&&a.payouts_enabled===true&&a.details_submitted===true&&a.capabilities?.card_payments==='active'&&a.capabilities?.transfers==='active'&&!a.requirements?.disabled_reason&&!a.requirements?.past_due?.length&&!a.requirements?.currently_due?.length;}
async function platform(c,env,ctx,forPayment=true){const a=await stripe(c,env,ctx,'/account');if(a.object!=='account'||a.id!==c.platform||a.country!=='DE')ctx.fail(503,'Stripe-Plattformkonto stimmt nicht mit der Konfiguration überein.');if(forPayment&&(a.charges_enabled!==true||a.payouts_enabled!==true||a.details_submitted!==true||(a.capabilities?.card_payments!=null&&a.capabilities.card_payments!=='active')||a.requirements?.disabled_reason))ctx.fail(503,'Stripe-Plattformkonto ist nicht für Zahlungen bereit.');return a;}
const binding=(ctx,user,c)=>ctx.one(ctx.db,'SELECT * FROM payment_connect WHERE user_id=? AND mode=? AND platform_account_id=?',user,c.mode,c.platform);
async function sellerReady(c,env,ctx,user){const r=await binding(ctx,user,c);if(!r?.stripe_account_id)ctx.fail(409,'Verkäufer muss Stripe-Onboarding abschließen.');const a=await stripe(c,env,ctx,'/accounts/'+r.stripe_account_id);if(!validAccount(a,r,c)||!readyAccount(a))ctx.fail(409,'Verkäuferkonto ist nicht für Zahlungen bereit.');return r;}
async function maybeCreateSeller(c,env,ctx,user){
 let r=await binding(ctx,user,c);
 if(!r){
  await ctx.run(ctx.db,'INSERT OR IGNORE INTO payment_connect(user_id,mode,platform_account_id,attempt_id,attempt_started,created_at) VALUES(?,?,?,?,?,?)',user,c.mode,c.platform,ctx.uid(),now(),ctx.iso());
  r=await binding(ctx,user,c);
 }
 let a;
 if(!r.stripe_account_id){
  // Stripe v1 idempotency keys expire after >=24h. Never recreate an ambiguous old account.
  if(now()-r.attempt_started>=23*3600)ctx.fail(409,'Ein älterer Stripe-Vorgang muss vom Support abgeglichen werden.');
  a=await stripe(c,env,ctx,'/accounts',{
    country:'DE','controller[fees][payer]':'application','controller[losses][payments]':'application','controller[stripe_dashboard][type]':'express',
    'capabilities[card_payments][requested]':'true','capabilities[transfers][requested]':'true','metadata[cardvestra_onboard]':r.attempt_id,
  },'cv-connect-'+r.attempt_id);
  if(!validAccount(a,r,c))ctx.fail(409,'Verbindung zum Verkäuferkonto konnte nicht sicher bestätigt werden.');
  await ctx.run(ctx.db,'UPDATE payment_connect SET stripe_account_id=? WHERE user_id=? AND mode=? AND platform_account_id=? AND attempt_id=? AND (stripe_account_id IS NULL OR stripe_account_id=?)',a.id,user,c.mode,c.platform,r.attempt_id,a.id);
  r=await binding(ctx,user,c);
  if(r.stripe_account_id!==a.id)ctx.fail(409,'Verkäuferkonto konnte nicht eindeutig gespeichert werden.');
 }else{
  a=await stripe(c,env,ctx,'/accounts/'+r.stripe_account_id);
  if(!validAccount(a,r,c))ctx.fail(409,'Verkäuferkonto stimmt nicht überein.');
 }
 return r;
}
const orderSelect='SELECT p.*,b.handle buyer_handle,s.handle seller_handle FROM payment_orders p LEFT JOIN users b ON b.id=p.buyer_id LEFT JOIN users s ON s.id=p.seller_id';
async function order(ctx,id,user){return ctx.one(ctx.db,orderSelect+' WHERE p.id=? AND (p.buyer_id=? OR p.seller_id=?)',id,user,user);}
async function orderFor(ctx,id,user,actor=null){const o=await order(ctx,id,user);if(!o||actor&&o[actor+'_id']!==user)ctx.fail(404,'Bestellung nicht gefunden.');return o;}
async function encryptAddress(c,o,address){const key=await crypto.subtle.importKey('raw',c.key,'AES-GCM',false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:E.encode('cv-address:'+o.id)},key,E.encode(JSON.stringify(address)));return b64(iv)+'.'+b64(data);}
async function decryptAddress(c,o){const [iv,data]=o.shipping_ciphertext.split('.');const key=await crypto.subtle.importKey('raw',c.key,'AES-GCM',false,['decrypt']);return JSON.parse(D.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:E.encode('cv-address:'+o.id)},key,unb64(data))));}
async function view(c,o){
 const result={id:o.id,offerId:o.offer_id,listingId:o.listing_id,buyer:{id:o.buyer_id,handle:o.buyer_handle||null},seller:{id:o.seller_id,handle:o.seller_handle||null},cardName:o.card_name,quantity:o.quantity,amountMinor:o.amount_minor,feeMinor:o.fee_minor,currency:o.currency,status:o.status,reason:o.reason,tracking:o.tracking,createdAt:o.created_at,updatedAt:o.updated_at,paidAt:o.paid_at,mode:o.mode};
 if(o.shipping_ciphertext&&['paid','shipped'].includes(o.status)&&c.key&&o.mode===c.mode&&o.platform_account_id===c.platform){try{result.shippingAddress=await decryptAddress(c,o);}catch{result.shippingAddressUnavailable=true;}}
 return result;
}
const checkoutMetadata=o=>({cardvestra_order:o.id,cardvestra_nonce:o.checkout_nonce,cardvestra_offer:o.offer_id,cardvestra_listing:o.listing_id});
function sameMeta(obj,o){return Object.entries(checkoutMetadata(o)).every(([k,v])=>obj?.metadata?.[k]===v);}
function validSession(s,o,c){
 return s?.object==='checkout.session'&&isSession(s.id,o.mode)&&(!o.stripe_session_id||o.stripe_session_id===s.id)&&s.livemode===live(c)&&s.mode==='payment'&&s.currency==='eur'&&s.amount_subtotal===o.amount_minor&&s.amount_total===o.amount_minor&&s.client_reference_id===o.id&&sameMeta(s,o);
}
async function retrieveSession(c,env,ctx,id){if(!isSession(id,c.mode))ctx.fail(400,'Checkout-ID ungültig.');return stripe(c,env,ctx,'/checkout/sessions/'+id+'?expand%5B%5D=payment_intent');}
function safeAddress(s){const details=s.collected_information?.shipping_details??s.shipping_details;const a=details?.address;if(!details||!a||a.country!=='DE')return null;const out={name:details.name,line1:a.line1,line2:a.line2||'',city:a.city,postalCode:a.postal_code,country:'DE',state:a.state||''};for(const [k,v] of Object.entries(out)){if(typeof v!=='string'||v.length>300||(['name','line1','city','postalCode'].includes(k)&&!v.trim()))return null;}return out;}
async function verifiedPayment(c,env,ctx,o,s){
 if(!validSession(s,o,c)||s.status!=='complete'||s.payment_status!=='paid')return null;
 const piId=refId(s.payment_intent);
 if(!isPI(piId)||o.stripe_payment_intent_id&&o.stripe_payment_intent_id!==piId)return null;
 const p=typeof s.payment_intent==='object'?s.payment_intent:await stripe(c,env,ctx,'/payment_intents/'+piId);
 if(p?.object!=='payment_intent'||p.id!==piId||p.livemode!==live(c)||p.status!=='succeeded'||p.currency!=='eur'||p.amount!==o.amount_minor||p.amount_received!==o.amount_minor||refId(p.transfer_data?.destination)!==o.seller_account_id||(p.application_fee_amount??0)!==o.fee_minor||!sameMeta(p,o))return null;
 const chargeId=refId(p.latest_charge);if(!isCharge(chargeId))return null;
 const charge=await stripe(c,env,ctx,'/charges/'+chargeId);
 if(charge?.object!=='charge'||charge.id!==chargeId||charge.livemode!==live(c)||refId(charge.payment_intent)!==piId||charge.amount!==o.amount_minor||charge.currency!=='eur'||charge.paid!==true||charge.captured!==true||charge.amount_refunded!==0||charge.disputed!==false)return null;
 const address=safeAddress(s);return address?{piId,address}:null;
}
async function safeExpired(c,env,ctx,o,s){
 if(!validSession(s,o,c)||s.status!=='expired'||s.payment_status!=='unpaid')return false;
 if(s.payment_intent==null)return true;
 const id=refId(s.payment_intent);if(!isPI(id))return false;
 const pi=typeof s.payment_intent==='object'?s.payment_intent:await stripe(c,env,ctx,'/payment_intents/'+id);
 return pi?.id===id&&pi.object==='payment_intent'&&pi.livemode===live(c)&&pi.status==='canceled'&&pi.amount_received===0;
}
async function createSession(c,env,ctx,o){
 const fields={mode:'payment','payment_method_types[0]':'card','adaptive_pricing[enabled]':'false',
   success_url:c.origin+'/?payment=return#offers',cancel_url:c.origin+'/?payment=cancel#offers',
   client_reference_id:o.id,'shipping_address_collection[allowed_countries][0]':'DE',
   'line_items[0][price_data][currency]':'eur','line_items[0][price_data][product_data][name]':o.card_name.slice(0,200)+' · '+o.quantity+' Exemplare','line_items[0][price_data][unit_amount]':o.amount_minor,'line_items[0][quantity]':'1',
   'payment_intent_data[transfer_data][destination]':o.seller_account_id,
 };
 if(o.fee_minor>0)fields['payment_intent_data[application_fee_amount]']=o.fee_minor;
 for(const [k,v] of Object.entries(checkoutMetadata(o))){fields['metadata['+k+']']=v;fields['payment_intent_data[metadata]['+k+']']=v;}
 return stripe(c,env,ctx,'/checkout/sessions',fields,'cv-checkout-'+o.checkout_nonce);
}
async function readRaw(ctx,req,max=1048576){
 if(Number(req.headers.get('content-length')||0)>max)ctx.fail(413,'Webhook zu groß.');
 const reader=req.body?.getReader(),chunks=[];let n=0;if(!reader)ctx.fail(400,'Webhook fehlt.');
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();ctx.fail(413,'Webhook zu groß.');}chunks.push(value);}
 const raw=new Uint8Array(n);let off=0;for(const x of chunks){raw.set(x,off);off+=x.length;}return raw;
}
function constantEq(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
async function verifiedEvent(c,ctx,req){
 const sig=req.headers.get('stripe-signature')||'';if(!sig||sig.length>8192)ctx.fail(400,'Webhook-Signatur ungültig.');
 const fields=sig.split(',').map(p=>p.trim().split('=')), ts=fields.filter(x=>x[0]==='t').map(x=>x[1]),sigs=fields.filter(x=>x[0]==='v1').map(x=>x[1]).filter(x=>/^[a-f0-9]{64}$/i.test(x||''));
 if(ts.length!==1||!/^\d{10,12}$/.test(ts[0]||'')||Math.abs(now()-Number(ts[0]))>300||!sigs.length||sigs.length>10)ctx.fail(400,'Webhook-Signatur ungültig oder abgelaufen.');
 const raw=await readRaw(ctx,req),prefix=E.encode(ts[0]+'.'),message=new Uint8Array(prefix.length+raw.length);message.set(prefix);message.set(raw,prefix.length);
 const key=await crypto.subtle.importKey('raw',E.encode(c.wh),{name:'HMAC',hash:'SHA-256'},false,['sign']);const hex=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,message)),x=>x.toString(16).padStart(2,'0')).join('');
 if(!sigs.some(s=>constantEq(s.toLowerCase(),hex)))ctx.fail(400,'Webhook-Signatur ungültig.');
 let v;try{v=JSON.parse(D.decode(raw));}catch{ctx.fail(400,'Webhook ungültig.');}
 if(v?.object!=='event'||!isEvent(v.id)||v.livemode!==live(c)||v.account&&v.account!==c.platform||typeof v.type!=='string'||!v.data?.object)ctx.fail(400,'Webhook gehört nicht zu diesem Zahlungsbetrieb.');
 return v;
}
const eventStatement=(ctx,c,v,o)=>ctx.db.prepare('INSERT OR IGNORE INTO payment_events(event_id,mode,order_id,event_type,received_at) VALUES(?,?,?,?,?)').bind(v.id,c.mode,o.id,v.type,ctx.iso());
async function review(c,ctx,o,reason,v=null){
 const st=[ctx.db.prepare("UPDATE payment_orders SET status='review_required',reason=?,updated_at=? WHERE id=? AND status IN ('reserved','checkout_open','paid','shipped','received')").bind(reason,ctx.iso(),o.id)];
 if(v)st.push(eventStatement(ctx,c,v,o));
 await ctx.db.batch(st);
}
async function webhook(c,env,ctx,req){
 // New sales may be switched off but signed outstanding events remain processable.
 ensureConfig(c,ctx);verifyOrigin(c,ctx,req);
 const v=await verifiedEvent(c,ctx,req);
 if(await ctx.one(ctx.db,'SELECT event_id FROM payment_events WHERE event_id=?',v.id))return ctx.json({ok:true});
 const data=v.data.object;
 if(['charge.refunded','charge.dispute.created'].includes(v.type)){
  const chargeId=v.type==='charge.refunded'?data.id:refId(data.charge);
  if(!isCharge(chargeId))ctx.fail(400,'Webhook ungültig.');
  await platform(c,env,ctx,false);
  const charge=await stripe(c,env,ctx,'/charges/'+chargeId),pi=refId(charge.payment_intent);
  if(!isPI(pi)||charge.id!==chargeId||charge.livemode!==live(c))ctx.fail(400,'Webhook-Objekt stimmt nicht überein.');
  const o=await ctx.one(ctx.db,'SELECT * FROM payment_orders WHERE stripe_payment_intent_id=?',pi);
  if(!o)return ctx.json({ok:true});
  matchingOrder(c,ctx,o);
  if(v.type==='charge.refunded'&&!(charge.amount_refunded>0)||v.type==='charge.dispute.created'&&charge.disputed!==true)ctx.fail(409,'Stripe-Ereignis noch nicht verifizierbar.');
  await review(c,ctx,o,'Rückzahlung oder Streitfall: manueller Abgleich notwendig.',v);
  return ctx.json({ok:true});
 }
 if(!['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(v.type))return ctx.json({ok:true});
 if(data.object!=='checkout.session'||!isSession(data.id,c.mode))ctx.fail(400,'Webhook-Objekt ungültig.');
 const orderId=data.metadata?.cardvestra_order;
 if(typeof orderId!=='string'||orderId.length>100)return ctx.json({ok:true});
 let o=await ctx.one(ctx.db,'SELECT * FROM payment_orders WHERE id=?',orderId);
 if(!o)return ctx.json({ok:true});
 matchingOrder(c,ctx,o);
 await platform(c,env,ctx,false);const s=await retrieveSession(c,env,ctx,data.id);
 if(!validSession(s,o,c)||!sameMeta(data,o)||!o.checkout_started){
  // If a *different* session is associated with a known order, stop, do not release/transmit inventory.
  await review(c,ctx,o,'Checkout-Daten stimmen nicht mit Bestellung überein.',v);return ctx.json({ok:true});
 }
 if(['paid','shipped','received','cancelled','review_required'].includes(o.status)){
  // A later matching notification must never downgrade or duplicate fulfillment.
  if(o.status==='cancelled'&&s.payment_status==='paid')ctx.fail(409,'Stornierte Bestellung erfordert Zahlungsabgleich.');
  await ctx.db.batch([eventStatement(ctx,c,v,o)]);return ctx.json({ok:true});
 }
 if(o.status!=='checkout_open')ctx.fail(409,'Checkout noch nicht nachvollziehbar.');
 if(s.payment_status==='paid'){
  const paid=await verifiedPayment(c,env,ctx,o,s);
  if(!paid){await review(c,ctx,o,'Zahlung oder Lieferanschrift nicht eindeutig verifiziert.',v);return ctx.json({ok:true});}
  const encrypted=await encryptAddress(c,o,paid.address),at=ctx.iso();
  // D1/SQLite batch + trigger: inventory update, accepted offer, audit, event ID all commit together.
  await ctx.db.batch([ctx.db.prepare("UPDATE payment_orders SET stripe_session_id=?,stripe_payment_intent_id=?,shipping_ciphertext=?,status='paid',paid_at=?,updated_at=? WHERE id=? AND status='checkout_open' AND (stripe_session_id IS NULL OR stripe_session_id=?)").bind(s.id,paid.piId,encrypted,at,at,o.id,s.id),eventStatement(ctx,c,v,o)]);
  return ctx.json({ok:true});
 }
 if(await safeExpired(c,env,ctx,o,s)){
  await ctx.db.batch([ctx.db.prepare("UPDATE payment_orders SET stripe_session_id=?,status='cancelled',reason='Checkout abgelaufen.',updated_at=? WHERE id=? AND status='checkout_open' AND (stripe_session_id IS NULL OR stripe_session_id=?)").bind(s.id,ctx.iso(),o.id,s.id),eventStatement(ctx,c,v,o)]);return ctx.json({ok:true});
 }
 // Card-only checkout: a complete but unpaid/failed state cannot authorize inventory movement.
 // Return retryable failure for transient state (e.g., payment API eventual consistency).
 ctx.fail(409,'Zahlungsstatus noch nicht abschließend verifizierbar.');
}
export async function paymentRoute(req,env,ctx){
 const path=new URL(req.url).pathname,method=req.method;
 if(!path.startsWith('/api/payments/'))return null;
 const c=configuration(env),{db,json,fail,text,one,all,run,b,requireUser,uid,iso,throttle,audit}=ctx;
 if(path==='/api/payments/status'&&method==='GET')return json({enabled:c.enabled,reason:c.reason,currency:'EUR',feeBps:c.feeBps,mode:c.mode});
 if(path==='/api/payments/webhook'&&method==='POST')return webhook(c,env,ctx,req);
 const u=requireUser();
 if(path==='/api/payments/orders'&&method==='GET'){const rows=await all(db,orderSelect+' WHERE p.buyer_id=? OR p.seller_id=? ORDER BY p.created_at DESC LIMIT 200',u,u);return json({orders:await Promise.all(rows.map(o=>view(c,o)))});}
 if(path==='/api/payments/connect'&&method==='GET'){
  if(!c.configured)return json({enabled:false,connected:false,ready:false,reason:c.reason});
  const r=await binding(ctx,u,c);
  if(!c.enabled||!r?.stripe_account_id)return json({enabled:c.enabled,connected:!!r?.stripe_account_id,ready:false,reason:c.reason||'Stripe-Onboarding erforderlich.'});
  await throttle(db,'stripe-connect-state:'+u,20,60);
  try{await platform(c,env,ctx);const a=await stripe(c,env,ctx,'/accounts/'+r.stripe_account_id);const ready=validAccount(a,r,c)&&readyAccount(a);return json({enabled:true,connected:true,ready,reason:ready?null:'Stripe-Verifizierung oder Auszahlungen noch nicht freigegeben.'});}catch{return json({enabled:true,connected:true,ready:false,reason:'Stripe-Kontostatus derzeit nicht verifizierbar.'});}
 }
 if(path==='/api/payments/connect/onboard'&&method==='POST'){
  ensureConfig(c,ctx,true);verifyOrigin(c,ctx,req);await throttle(db,'stripe-onboard:'+u,5,3600);await emptyBody(b,fail);await platform(c,env,ctx);
  const r=await maybeCreateSeller(c,env,ctx,u),link=await stripe(c,env,ctx,'/account_links',{account:r.stripe_account_id,type:'account_onboarding','collection_options[fields]':'eventually_due',return_url:c.origin+'/?stripe=return#profile',refresh_url:c.origin+'/?stripe=refresh#profile'},'cv-account-link-'+uid());
  if(link.object!=='account_link'||!Number.isInteger(link.expires_at)||link.expires_at<=now())fail(502,'Stripe-Onboarding-Link ungültig.');
  return json({url:stripeURL(ctx,link.url,'connect.stripe.com')});
 }
 const approve=path.match(/^\/api\/payments\/offers\/([^/]+)\/approve$/);
 if(approve&&method==='POST'){
  ensureConfig(c,ctx,true);verifyOrigin(c,ctx,req);await throttle(db,'stripe-approve:'+u,20,3600);await emptyBody(b,fail);
  const id=text(decodeURIComponent(approve[1]),80,true),off=await one(db,'SELECT o.id offer_id,o.status offer_status,o.requester_id,l.*,c.card_id,c.quantity stock,c.serial,c.archived,c.transferred,d.name card_name,c.user_id owner FROM offers o JOIN listings l ON l.id=o.listing_id JOIN collection c ON c.id=l.item_id JOIN cards d ON d.id=c.card_id WHERE o.id=? AND l.seller_id=?',id,u);
  if(!off)fail(404,'Kaufanfrage nicht gefunden.');
  const existing=await one(db,'SELECT id FROM payment_orders WHERE offer_id=? AND seller_id=?',id,u);
  if(existing){return json({order:await view(c,await orderFor(ctx,existing.id,u,'seller'))});}
  if(off.kind!=='sale'||off.offer_status!=='pending'||off.status!=='active'||off.owner!==u||off.requester_id===u||off.stock<off.quantity||off.archived||off.transferred||off.currency!=='EUR'||off.serial&&off.quantity!==1)fail(409,'Kaufanfrage nicht verfügbar (nur EUR-Angebote).');
  if(await one(db,'SELECT 1 FROM social_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)',u,off.requester_id,off.requester_id,u))fail(409,'Kaufanfrage nicht verfügbar.');
  const amount=Math.round(off.price*100);if(!Number.isSafeInteger(amount)||amount<50||amount>99999999||Math.abs(off.price*100-amount)>0.00001)fail(409,'Preis muss ein exakter EUR-Centbetrag von mindestens 0,50 € sein.');
  await platform(c,env,ctx);const seller=await sellerReady(c,env,ctx,u),oid=uid(),at=iso(),fee=Math.floor(amount*c.feeBps/10000);
  await run(db,'INSERT INTO payment_orders(id,offer_id,listing_id,item_id,card_id,card_name,buyer_id,seller_id,quantity,amount_minor,fee_minor,currency,mode,platform_account_id,seller_account_id,checkout_nonce,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',oid,id,off.id,off.item_id,off.card_id,off.card_name,off.requester_id,u,off.quantity,amount,fee,'EUR',c.mode,c.platform,seller.stripe_account_id,uid(),'reserved',at,at);
  await audit(db,u,'sale_reserved',oid);return json({order:await view(c,await orderFor(ctx,oid,u,'seller'))},201);
 }
 const action=path.match(/^\/api\/payments\/orders\/([^/]+)\/(checkout|cancel|ship|receive)$/);
 if(action&&method==='POST'){
  const id=text(decodeURIComponent(action[1]),80,true),act=action[2];
  let o=await orderFor(ctx,id,u,act==='checkout'||act==='receive'?'buyer':act==='ship'?'seller':null);
  if(act==='checkout'){
   ensureConfig(c,ctx,true);verifyOrigin(c,ctx,req);matchingOrder(c,ctx,o);await throttle(db,'stripe-checkout:'+u,12,3600);await emptyBody(b,fail);
   if(!['reserved','checkout_open'].includes(o.status))fail(409,'Bestellung kann nicht bezahlt werden.');
   await platform(c,env,ctx);const seller=await sellerReady(c,env,ctx,o.seller_id);if(seller.stripe_account_id!==o.seller_account_id)fail(409,'Verkäuferkonto wurde geändert.');
   if(o.status==='reserved'){
    await run(db,"UPDATE payment_orders SET status='checkout_open',checkout_started=?,updated_at=? WHERE id=? AND status='reserved' AND checkout_started IS NULL",now(),iso(),o.id);
    o=await orderFor(ctx,id,u,'buyer');
   }
   if(o.status!=='checkout_open'||!o.checkout_started)fail(409,'Bestellung nicht mehr verfügbar.');
   if(!o.stripe_session_id&&now()-o.checkout_started>=23*3600){await review(c,ctx,o,'Veralteter Checkout: manueller Abgleich erforderlich.');fail(409,'Checkout muss durch Support geprüft werden.');}
   const s=o.stripe_session_id?await retrieveSession(c,env,ctx,o.stripe_session_id):await createSession(c,env,ctx,o);
   if(!validSession(s,o,c)){await review(c,ctx,o,'Checkout-Antwort stimmt nicht mit Bestellung überein.');fail(409,'Checkout konnte nicht sicher bestätigt werden.');}
   await run(db,"UPDATE payment_orders SET stripe_session_id=?,updated_at=? WHERE id=? AND status='checkout_open' AND (stripe_session_id IS NULL OR stripe_session_id=?)",s.id,iso(),o.id,s.id);
   o=await orderFor(ctx,id,u,'buyer');
   if(o.status!=='checkout_open'||o.stripe_session_id!==s.id||s.status!=='open'||s.payment_status!=='unpaid')fail(409,'Checkout ist nicht mehr offen. Bestellstatus prüfen.');
   return json({url:stripeURL(ctx,s.url,'checkout.stripe.com'),order:await view(c,o)});
  }
  if(act==='cancel'){
   await throttle(db,'stripe-cancel:'+u,20,3600);await emptyBody(b,fail);
   if(o.status==='cancelled')return json({order:await view(c,o)});
   if(o.status==='reserved'){
    const r=await run(db,"UPDATE payment_orders SET status='cancelled',reason='Vor Checkout zurückgezogen.',updated_at=? WHERE id=? AND status='reserved' AND checkout_started IS NULL",iso(),o.id);
    if(!changes(r))fail(409,'Checkout wurde inzwischen gestartet. Bitte erneut prüfen.');
   }else if(o.status==='checkout_open'){
    ensureConfig(c,ctx);verifyOrigin(c,ctx,req);matchingOrder(c,ctx,o);
    if(!o.stripe_session_id)fail(409,'Checkout-Zustand unbekannt. Abgleich erforderlich; Reservierung bleibt bestehen.');
    await platform(c,env,ctx,false);let s=await retrieveSession(c,env,ctx,o.stripe_session_id);
    if(!validSession(s,o,c))fail(409,'Checkout-Zustand nicht verifizierbar.');
    if(s.status==='open'&&s.payment_status==='unpaid'){await stripe(c,env,ctx,'/checkout/sessions/'+o.stripe_session_id+'/expire',{},'cv-expire-'+o.checkout_nonce);s=await retrieveSession(c,env,ctx,o.stripe_session_id);}
    if(!await safeExpired(c,env,ctx,o,s))fail(409,'Checkout kann nicht sicher storniert werden.');
    const r=await run(db,"UPDATE payment_orders SET status='cancelled',reason='Stripe-Checkout beendet.',updated_at=? WHERE id=? AND status='checkout_open' AND stripe_session_id=?",iso(),o.id,s.id);
    if(!changes(r))fail(409,'Bestellung wurde inzwischen aktualisiert.');
   }else fail(409,'Bezahlte oder ungeklärte Bestellung kann nicht automatisch storniert werden.');
   return json({order:await view(c,await orderFor(ctx,id,u))});
  }
  if(act==='ship'){
   await throttle(db,'stripe-ship:'+u,30,3600);
   const v=await b(),tracking=text(v.tracking,120,true);if(o.status!=='paid')fail(409,'Bestellung ist nicht als bezahlt bestätigt.');
   ensureConfig(c,ctx);verifyOrigin(c,ctx,req);matchingOrder(c,ctx,o);await platform(c,env,ctx,false);
   if(!o.stripe_session_id||!await verifiedPayment(c,env,ctx,o,await retrieveSession(c,env,ctx,o.stripe_session_id))){await review(c,ctx,o,'Zahlungsstatus vor Versand nicht eindeutig.');fail(409,'Zahlungsabgleich nötig.');}
   const r=await run(db,"UPDATE payment_orders SET status='shipped',tracking=?,updated_at=? WHERE id=? AND status='paid'",tracking,iso(),o.id);
   if(!changes(r))fail(409,'Bestellung wurde inzwischen aktualisiert.');await audit(db,u,'sale_shipped_reported',o.id);
   return json({order:await view(c,await orderFor(ctx,id,u,'seller'))});
  }
  if(act==='receive'){
   await throttle(db,'stripe-receive:'+u,30,3600);await emptyBody(b,fail);if(o.status!=='shipped')fail(409,'Versand wurde noch nicht bestätigt.');
   const r=await run(db,"UPDATE payment_orders SET status='received',shipping_ciphertext=NULL,updated_at=? WHERE id=? AND status='shipped'",iso(),o.id);
   if(!changes(r))fail(409,'Bestellung wurde inzwischen aktualisiert.');await audit(db,u,'sale_received_reported',o.id);
   return json({order:await view(c,await orderFor(ctx,id,u,'buyer'))});
  }
 }
 fail(404,'Zahlungsroute nicht gefunden.');
}
async function emptyBody(b,fail){if(Object.keys(await b()).length)fail(400,'Keine weiteren Zahlungsparameter erlaubt.');}
