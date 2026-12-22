import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {resultState,orderRef,quote,checkoutURL,intent,verified,matches} from '../lib/bayarcash.mjs';
import handler from '../api/bayarcash.mjs';
const body={id:'12345678-1234-4123-8123-123456789012',outlets:[{plan:'Pro',qty:25,pos:false}],ship:'8',expected:60700};
const ref=orderRef(body.id),row={ref,sen:60700};
const origin='https://preview.example.com';
function request(op,data=body){
  const res={code:200,setHeader(){},status(n){this.code=n;return this},end(){return this.code},send(){return this.code},json(v){return this.code===200?v:this.code}};
  return handler({method:op==='status'?'GET':'POST',query:{op,ref},headers:{origin,'content-type':'application/json'},body:data},res);
}
test('server price and invalid options',()=>{
  assert.equal(quote(body),60700);
  assert.equal(quote({...body,ship:'0'}),59900);
  for(const qty of [-1,1.5,201])assert.throws(()=>quote({...body,outlets:[{...body.outlets[0],qty}]}));
  assert.throws(()=>quote({...body,ship:'pasang'}));
});
test('signed intent and redirect allowlist',()=>{
  const p=intent(row,{origin,secret:'fixture',portal:'demo'});
  assert.equal(p.checksum,createHmac('sha256','fixture').update(['607.00',ref,'qa@example.com','BinaMenu QA','1'].join('|')).digest('hex'));
  assert.throws(()=>checkoutURL({...p,url:'https://example.org/payment-intent/pi_1'},row));
});
test('sandbox proxy disables production and sends only cart fields',async t=>{
 Object.assign(process.env,{BC_MODE:'sandbox',BC_QA_KEY:'fixture',BC_ORIGIN:origin,VERCEL_ENV:'production'});
 assert.equal(await request('start'),503);
 process.env.VERCEL_ENV='preview';
 t.mock.method(globalThis,'fetch',async (path,opts)=>{
   assert.equal(opts.headers['x-bm-test'],'fixture');
   assert.deepEqual(JSON.parse(opts.body),{...body,origin});
   return Response.json({url:'test'});
 });
 assert.deepEqual(await request('start',{...body,name:'private'}),{url:'test'});
 assert.equal(await request('callback'),403);
});
test('signed callback rejects changed amount and wrong currency',()=>{
 const d={order_number:ref,amount:'607.00',currency:'MYR',record_type:'transaction',status:3,transaction_id:'trx_test'};
 d.checksum=createHmac('sha256','fixture').update(['607.00','MYR','','','',ref,'','','','transaction','3','','trx_test'].join('|')).digest('hex');
 assert.ok(verified(d,'fixture')&&matches(d,row));
 assert.ok(!verified({...d,amount:'1.00'},'fixture'));
 assert.ok(!matches({...d,currency:'USD'},row));
});

test('short, stable FPX reference',()=>{assert.match(ref,/^BM[A-F0-9]{16}$/);assert.equal(ref,orderRef(body.id));assert.notEqual(ref,orderRef(body.id+'a'))});

test('query-free gateway URLs and failure handling',()=>{
  const req=intent(row,{origin,secret:'test',portal:'fixture'});
  for(const link of [req.return_url,req.callback_url])assert.equal(new URL(link).search,'');
  assert.equal(resultState({attempts:[{status:2}]},false),'failed');
  assert.equal(resultState({status:'paid'},false),'pending');
});
