import {resultState,orderRef,quote,intent,verified,matches,gateway,checkoutURL} from '../lib/bayarcash.mjs';
const env=process.env;
function config(){
  const cfg={origin:env.BC_ORIGIN,portal:env.BC_PORTAL,secret:env.BC_SECRET,
    token:env.BC_TOKEN,db:env.BC_TEST_DB_URL,key:env.BC_TEST_DB_KEY};
  if(env.BC_MODE!=='sandbox'||env.VERCEL_ENV==='production'||!Object.values(cfg).every(Boolean)||
    !/^https:\/\/[a-z0-9.-]+$/.test(cfg.origin)||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.db))return null;
  return cfg;
}
async function db(cfg,query,method='GET',data){
  const r=await fetch(cfg.db+'/rest/v1/bm_fpx_test?'+query,{
    headers:{apikey:cfg.key,...(cfg.key.startsWith('eyJ')?{Authorization:'Bearer '+cfg.key}:{}),
    'Content-Type':'application/json',Prefer:'return=representation,resolution=ignore-duplicates'},
    method,body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!r.ok)throw Error('ledger');
  return (await r.json())[0];
}
const reference=/^BM[A-F0-9]{16}$/;
async function confirm(cfg,row,id) {
  if(!/^trx_[a-zA-Z0-9_-]+$/.test(id))return false;
  if(row.txn)return row.txn===id;
  const trx=await gateway('transactions/'+id,cfg);
  if(trx.id!==id||!matches(trx,row)||String(trx.status)!=='3')return false;
  const filter='ref=eq.'+row.ref;
  const saved=await db(cfg,filter+'&txn=is.null','PATCH',{txn:id})??await db(cfg,filter);
  return saved?.txn===id;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  const cfg=config(),op=req.query.op??(req.method==='GET'?'return':'callback');
  if(op==='mode')return res.json({sandbox:!!cfg});
  if(!cfg)return res.status(503).json({error:'disabled'});
  try{
    if(op==='return'){
      const ref=req.query.order_number??req.query.ref;
      if(!reference.test(ref))return res.status(400).end();
      return res.redirect(303,'/checkout.html?test='+ref);
    }
    if(op==='status' && req.method==='GET' && reference.test(req.query.ref)){
      const row=await db(cfg,'ref=eq.'+req.query.ref);
      if(!row||row.txn||!row.intent_id)return res.json({paid:!!row?.txn});
      if(!/^pi_[a-zA-Z0-9_-]+$/.test(row.intent_id))return res.status(409).end();
      const pi=await gateway('payment-intents/'+row.intent_id,cfg);
      if(pi.id!==row.intent_id||!matches(pi,row))return res.status(409).end();
      const attempt=pi.attempts?.find(t=>String(t.status)==='3'&&matches(t,row));
      const paid=pi.status==='paid'&&!!attempt&&await confirm(cfg,row,attempt.transaction_id);
      return res.json({paid,state:resultState(pi,paid)});
    }
    if(req.method!=='POST')return res.status(405).end();
    const d=req.body;
    if(!d||typeof d!=='object'||JSON.stringify(d).length>16000)return res.status(400).end();
    if(op==='start'){
      if(req.headers.origin!==cfg.origin||!req.headers['content-type']?.startsWith('application/json'))return res.status(403).end();
      if(typeof d.id!=='string'||!/^([a-f0-9]{8})-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(d.id))return res.status(400).end();
      let sen;
      try{sen=quote(d)}catch{return res.status(422).end()}
      if(sen!==d.expected)return res.status(409).end();
      const ref=orderRef(d.id);
      const row=await db(cfg,'on_conflict=ref','POST',{ref,sen})??await db(cfg,'ref=eq.'+ref);
      if(!row||row.sen!==sen||row.txn||Date.now()-Date.parse(row.created_at)>23*3600000)return res.status(409).end();
      const payment=await gateway('payment-intents',cfg,intent(row,cfg),d.id);
      const url=checkoutURL(payment,row);
      if(!/^pi_[a-zA-Z0-9_-]+$/.test(payment.id))return res.status(502).end();
      const filter='ref=eq.'+ref;
      const saved=await db(cfg,filter+'&intent_id=is.null','PATCH',{intent_id:payment.id})??await db(cfg,filter);
      if(saved?.intent_id!==payment.id||saved.txn)return res.status(409).end();
      return res.json({url});
    }
    if(op!=='callback'||!verified(d,cfg.secret)||!reference.test(d.order_number))return res.status(403).end();
    const filter='ref=eq.'+d.order_number;
    const row=await db(cfg,filter);
    if(!row||!matches(d,row))return res.status(409).end();
    if(String(d.status)!=='3')return res.status(200).send('OK');
    if(row.txn&&row.txn!==d.transaction_id)return res.status(409).end();
    if(!await confirm(cfg,row,d.transaction_id))return res.status(503).end();
    return res.status(200).send('OK');
  }catch{return res.status(502).json({error:'verification_unavailable'})}
}
