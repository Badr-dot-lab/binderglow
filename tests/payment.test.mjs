import {test} from 'node:test';
import assert from 'node:assert/strict';
import {connect} from '../scripts/db.mjs';
import {paymentRoute} from '../src/payments.mjs';

// All names, accounts, keys, Stripe responses and events below are TEST-ONLY.
// A fresh SQLite in-memory database applies the checkout's migrations via connect().
// Never makes a real Stripe API call; any unmocked fetch is a test failure.
test('Stripe Connect: fail-closed configuration, atomic purchase, replay and lifecycle safeguards (mock only)',async t=>{
  const db=connect(':memory:');
  const realFetch=globalThis.fetch;
  globalThis.fetch=async()=>{throw Error('Network calls are forbidden in mock payments tests');};
  t.after(()=>{globalThis.fetch=realFetch;db.close();});
  const run=async(db,s,...p)=>db.prepare(s).bind(...p).run();
  const one=async(db,s,...p)=>db.prepare(s).bind(...p).first();
  const all=async(db,s,...p)=>db.prepare(s).bind(...p).all().results;
  const stamp=()=>new Date().toISOString();
  const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
  const text=(s,n,req)=>{if(typeof s!=='string'||s.length>n||req&&!s.trim())fail(400,'invalid');return s.trim();};
  for(const u of ['seller','buyer','other','blocked'])await run(db,'INSERT INTO users VALUES(?,?,?,?,?)',u,u,'{}','private',stamp());
  await run(db,'INSERT INTO cards VALUES(?,?,?,?,?)','testcard','magic','Card only used in tests','{}',stamp());
  async function seed(n,buyer='buyer',price=12.50,qty=2){
    await run(db,'INSERT INTO collection(id,user_id,card_id,quantity,created_at) VALUES(?,?,?,?,?)','item'+n,'seller','testcard',3,stamp());
    await run(db,'INSERT INTO listings VALUES(?,?,?,?,?,?,?,?,?)','listing'+n,'seller','item'+n,'sale',qty,price,'EUR','active',stamp());
    await run(db,'INSERT INTO offers VALUES(?,?,?,?,?,?)','offer'+n,'listing'+n,buyer,'pending','',stamp());
  }
  for(let n=1;n<=8;n++)await seed(n,n===3?'blocked':'buyer',n===5?12.345:12.50);
  await run(db,'INSERT INTO offers VALUES(?,?,?,?,?,?)','racer','listing1','other','pending','',stamp());
  await run(db,'INSERT INTO offers VALUES(?,?,?,?,?,?)','racer7','listing7','other','pending','',stamp());
  let ready=false,account=null,open=null,pi=null,charge=null,createCount=0,calls=[],simulateTimeout=false;
  function mockAccount(){return {...account,charges_enabled:ready,payouts_enabled:ready,details_submitted:ready,capabilities:ready?{card_payments:'active',transfers:'active'}:{},requirements:{currently_due:[],past_due:[]}};}
  const reply=x=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});
  const env={
    PAYMENTS_PUBLIC_ORIGIN:'https://test.example',PAYMENTS_MODE:'test',PAYMENTS_TEST_ISOLATED:'true',
    PAYMENTS_PLATFORM_ACCOUNT_ID:'acct_platform000',PAYMENTS_ENABLED:'true',
    PAYMENTS_ADDRESS_KEY:Buffer.alloc(32,42).toString('base64'),
    STRIPE_SECRET_KEY:'sk_test_mock_only_key',STRIPE_WEBHOOK_SECRET:'whsec_mock_only_key',
    PAYMENTS_COUNTRY:'DE',PAYMENTS_FEE_BPS:'500',
    stripeFetcher:async(url,opt)=>{
      const p=new URL(url).pathname, f=new URLSearchParams(opt.body||'');
      const meta=prefix=>Object.fromEntries([...f].filter(([k])=>k.startsWith(prefix+'[')).map(([k,v])=>[k.slice(prefix.length+1,-1),v]));
      calls.push([p,opt.method]);assert.equal(new URL(url).origin,'https://api.stripe.com');
      assert.equal(opt.headers['Stripe-Version'],'2026-12-16.endive');
      assert.equal(opt.headers.Authorization,'Bearer sk_test_mock_only_key');
      if(p==='/v1/account')return reply({id:'acct_platform000',object:'account',country:'DE',charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:'active'}});
      if(p==='/v1/accounts'&&opt.method==='POST'){
        assert(opt.headers['Idempotency-Key']);assert.equal(f.get('controller[stripe_dashboard][type]'),'express');
        account={id:'acct_seller0000',object:'account',country:'DE',controller:{is_controller:true,stripe_dashboard:{type:'express'},fees:{payer:'application'},losses:{payments:'application'}},metadata:meta('metadata')};
        return reply(mockAccount());
      }
      if(p==='/v1/accounts/acct_seller0000')return reply(mockAccount());
      if(p==='/v1/account_links'){
        assert.equal(new URL(f.get('refresh_url')).origin,'https://test.example');
        return reply({object:'account_link',expires_at:Math.floor(Date.now()/1000)+360,url:'https://connect.stripe.com/setup/test-only'});
      }
      if(p==='/v1/checkout/sessions'&&opt.method==='POST'){
        createCount++;assert(opt.headers['Idempotency-Key']);
        assert.equal(f.get('line_items[0][price_data][unit_amount]'),'1250');
        assert.equal(f.get('line_items[0][quantity]'),'1');
        assert.equal(f.get('payment_intent_data[application_fee_amount]'),'62');
        assert.equal(f.get('payment_intent_data[transfer_data][destination]'),'acct_seller0000');
        assert.equal(f.get('shipping_address_collection[allowed_countries][0]'),'DE');
        assert.equal(new URL(f.get('success_url')).origin,'https://test.example');
        assert.equal(new URL(f.get('cancel_url')).origin,'https://test.example');
        assert.equal(f.get('payment_method_types[0]'),'card');
        if(simulateTimeout)throw Error('TEST ONLY ambiguous upstream timeout');
        open={id:'cs_test_session'+createCount+'000',object:'checkout.session',status:'open',payment_status:'unpaid',livemode:false,mode:'payment',currency:'eur',amount_subtotal:1250,amount_total:1250,client_reference_id:f.get('client_reference_id'),metadata:meta('metadata'),payment_intent:null,url:'https://checkout.stripe.com/c/pay/mock-'+createCount};
        return reply(open);
      }
      if(p===('/v1/checkout/sessions/'+open?.id+'/expire')){open.status='expired';return reply(open);}
      if(p===('/v1/checkout/sessions/'+open?.id))return reply(open);
      if(p==='/v1/charges/ch_mock000')return reply(charge);
      throw Error('Unexpected mocked upstream request '+p);
    },
  };
  const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s});
  async function req(path,u=null,payload=null,method=payload===null?'GET':'POST',override=env,headers={}){
    const q=new Request('https://test.example'+path,{method,headers:{'content-type':'application/json',...headers},body:method==='POST'?typeof payload==='string'?payload:JSON.stringify(payload??{}):undefined});
    const ctx={db,u,auth:u?{id:u}:null,json,fail,text,num:Number,all,one,run,b:()=>q.json(),requireUser:()=>u||fail(401,'login'),uid:()=>crypto.randomUUID(),iso:stamp,throttle:async()=>{},audit:async()=>{},collection:async()=>[],userView:x=>x};
    try{const r=await paymentRoute(q,override,ctx);assert(r instanceof Response);return {status:r.status,...await r.json()};}
    catch(e){if(!e.status&&!/constraint|UNIQUE/i.test(e.message))throw e;return {status:e.status||409,error:e.message};}
  }
  async function event(type,session,evt='evt_complete000',wrong=false,old=false){
    const v={object:'event',id:evt,type,livemode:false,data:{object:session}};
    const raw=JSON.stringify(v),t=Math.floor(Date.now()/1000)-(old?1000:0);
    const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const sign=Buffer.from(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(t+'.'+raw))).toString('hex');
    return req('/api/payments/webhook',null,raw,'POST',env,{'stripe-signature':'t='+t+',v1='+(wrong?'aa'.repeat(32):sign)});
  }
  function markMockPaid(){
    pi={id:'pi_mock000',object:'payment_intent',livemode:false,status:'succeeded',currency:'eur',amount:1250,amount_received:1250,metadata:open.metadata,transfer_data:{destination:'acct_seller0000'},application_fee_amount:62,latest_charge:'ch_mock000'};
    charge={object:'charge',id:'ch_mock000',livemode:false,payment_intent:pi.id,amount:1250,currency:'eur',paid:true,captured:true,amount_refunded:0,disputed:false};
    open={...open,status:'complete',payment_status:'paid',payment_intent:pi,collected_information:{shipping_details:{name:'TEST ONLY',address:{line1:'Teststraße 1',city:'Berlin',country:'DE',postal_code:'10115'}}}};
  }

  // Default disabled, even with missing secrets; explicit isolated mode is required.
  assert.equal((await req('/api/payments/status')).enabled,true);
  assert.equal((await req('/api/payments/status',null,null,'GET',{})).enabled,false);
  assert.equal((await req('/api/payments/status',null,null,'GET',{...env,PAYMENTS_TEST_ISOLATED:'false'})).enabled,false);
  assert.equal((await req('/api/payments/connect/onboard','seller',{},'POST',{})).status,503);
  assert.equal(calls.length,0);
  assert.equal((await req('/api/payments/connect/onboard','seller',{})).url,'https://connect.stripe.com/setup/test-only');
  assert.equal((await req('/api/payments/connect','seller')).ready,false);ready=true;
  assert.equal((await req('/api/payments/connect','seller')).ready,true);

  // Only a seller accepts sale intent, and a reservation cannot be changed/cancelled through legacy APIs.
  assert.equal((await req('/api/payments/offers/offer1/approve','buyer',{})).status,404);
  const a=await req('/api/payments/offers/offer1/approve','seller',{});assert.equal(a.status,201);const oid=a.order.id;
  assert.equal((await req('/api/payments/offers/offer1/approve','seller',{})).order.id,oid);
  assert.equal((await req('/api/payments/offers/racer/approve','seller',{})).status,409);
  assert.throws(()=>db.raw.exec("UPDATE listings SET status='withdrawn' WHERE id='listing1'"),/reservation active/);
  assert.throws(()=>db.raw.exec("UPDATE offers SET status='cancelled' WHERE id='offer1'"),/reservation active/);
  assert.throws(()=>db.raw.exec("DELETE FROM users WHERE id='buyer'"),/requires resolution/);
  assert.throws(()=>db.raw.exec("UPDATE offers SET status='accepted' WHERE id='offer2'"),/verified payment required/);
  await run(db,'INSERT INTO social_blocks VALUES(?,?,?)','blocked','seller',stamp());
  assert.equal((await req('/api/payments/offers/offer3/approve','seller',{})).status,409);
  assert.equal((await req('/api/payments/offers/offer5/approve','seller',{})).status,409);

  // Server-calculated complete price, idempotent session creation and signed webhook fail-closed.
  assert.equal((await req('/api/payments/orders/'+oid+'/checkout','seller',{})).status,404);
  assert.equal((await req('/api/payments/orders/'+oid+'/checkout','buyer',{price:0})).status,400);
  const r=await req('/api/payments/orders/'+oid+'/checkout','buyer',{});assert.equal(r.status,200);assert.equal(r.order.status,'checkout_open');assert.equal(createCount,1);
  assert.equal((await req('/api/payments/orders/'+oid+'/checkout','buyer',{})).status,200);assert.equal(createCount,1);
  assert.equal((await event('checkout.session.completed',open,'evt_unpaid000')).status,409);
  for(const [wrong,old] of [[true,false],[false,true]])assert.equal((await event('checkout.session.completed',open,'evt_bad000',wrong,old)).status,400);
  assert.equal((await one(db,"SELECT quantity FROM collection WHERE id='item1'")).quantity,3);
  assert.equal((await one(db,"SELECT COUNT(*) n FROM collection WHERE user_id='buyer'")).n,0);
  await run(db,'INSERT INTO social_blocks VALUES(?,?,?)','buyer','seller',stamp());
  assert.equal((await req('/api/payments/offers/offer2/approve','seller',{})).status,409);

  // Existing orders can settle despite a new social block; exact and equivalent replay do not double-fulfill.
  markMockPaid();
  assert.equal((await event('checkout.session.completed',open)).status,200);
  assert.equal((await event('checkout.session.completed',open)).status,200);
  assert.equal((await event('checkout.session.completed',open,'evt_distinct000')).status,200);
  assert.equal((await one(db,"SELECT quantity FROM collection WHERE id='item1'")).quantity,1);
  assert.equal((await one(db,"SELECT COUNT(*) n FROM collection WHERE user_id='buyer'")).n,1);
  assert.equal((await one(db,"SELECT status FROM offers WHERE id='offer1'")).status,'accepted');
  assert.equal((await one(db,"SELECT status FROM offers WHERE id='racer'")).status,'declined');
  assert.equal((await one(db,"SELECT status FROM listings WHERE id='listing1'")).status,'traded');
  assert.equal((await one(db,"SELECT COUNT(*) n FROM payment_events")).n,2);
  assert(!(await one(db,'SELECT shipping_ciphertext FROM payment_orders WHERE id=?',oid)).shipping_ciphertext.includes('Teststraße'));

  // PII only visible to buyer/seller, tracking and receipt role-gated; refund requires human review.
  assert.equal((await req('/api/payments/orders','seller')).orders[0].shippingAddress.name,'TEST ONLY');
  assert.equal((await req('/api/payments/orders','other')).orders.length,0);
  assert.equal((await req('/api/payments/orders/'+oid+'/ship','buyer',{tracking:'MOCK'})).status,404);
  assert.equal((await req('/api/payments/orders/'+oid+'/ship','seller',{tracking:'MOCK'})).order.status,'shipped');
  assert.equal((await req('/api/payments/orders/'+oid+'/receive','buyer',{})).order.status,'received');
  assert.equal((await one(db,'SELECT shipping_ciphertext FROM payment_orders WHERE id=?',oid)).shipping_ciphertext,null);
  charge.amount_refunded=100;
  assert.equal((await event('charge.refunded',charge,'evt_refunded000')).status,200);
  assert.equal((await req('/api/payments/orders','buyer')).orders[0].status,'review_required');
  assert.equal((await one(db,"SELECT COUNT(*) n FROM collection WHERE user_id='buyer'")).n,1);

  // Pre-session or Stripe-confirmed expired cancellation never changes inventory.
  await run(db,"DELETE FROM social_blocks WHERE blocker_id='buyer' AND blocked_id='seller'");
  const o2=(await req('/api/payments/offers/offer2/approve','seller',{})).order.id;
  assert.equal((await req('/api/payments/orders/'+o2+'/cancel','buyer',{})).order.status,'cancelled');
  assert.equal((await one(db,"SELECT status FROM offers WHERE id='offer2'")).status,'cancelled');
  const o4=(await req('/api/payments/offers/offer4/approve','seller',{})).order.id;
  assert.equal((await req('/api/payments/orders/'+o4+'/checkout','buyer',{})).status,200);
  assert.equal((await req('/api/payments/orders/'+o4+'/cancel','seller',{})).order.status,'cancelled');
  assert.equal((await one(db,"SELECT quantity FROM collection WHERE id='item4'")).quantity,3);

  // Payment mismatch, even with valid signature, never fulfills and stays reserved for manual review.
  const o6=(await req('/api/payments/offers/offer6/approve','seller',{})).order.id;
  assert.equal((await req('/api/payments/orders/'+o6+'/checkout','buyer',{})).status,200);
  markMockPaid();pi.transfer_data.destination='acct_wrong0000';
  assert.equal((await event('checkout.session.completed',open,'evt_invaliddest000')).status,200);
  assert.equal((await one(db,'SELECT status FROM payment_orders WHERE id=?',o6)).status,'review_required');
  assert.equal((await one(db,"SELECT quantity FROM collection WHERE id='item6'")).quantity,3);
  assert.equal((await one(db,"SELECT COUNT(*) n FROM collection WHERE user_id='buyer'")).n,1);

  // Two simultaneous approvals for competing requests: exactly one reservation wins.
  const race=await Promise.all([req('/api/payments/offers/offer7/approve','seller',{}),req('/api/payments/offers/racer7/approve','seller',{})]);
  assert.deepEqual(race.map(x=>x.status).sort(),[201,409]);
  assert.equal((await one(db,"SELECT COUNT(*) n FROM payment_orders WHERE listing_id='listing7'")).n,1);

  // Ambiguous timeout: never assume no session was created, keep inventory reserved.
  const o8=(await req('/api/payments/offers/offer8/approve','seller',{})).order.id;
  simulateTimeout=true;
  assert.equal((await req('/api/payments/orders/'+o8+'/checkout','buyer',{})).status,503);
  assert.equal((await req('/api/payments/orders/'+o8+'/cancel','buyer',{})).status,409);
  assert.equal((await one(db,'SELECT status FROM payment_orders WHERE id=?',o8)).status,'checkout_open');
  assert.throws(()=>db.raw.exec("UPDATE listings SET status='withdrawn' WHERE id='listing8'"),/reservation active/);
});
