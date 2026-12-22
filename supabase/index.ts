import postgres from 'npm:postgres@3.4.7'
import {createHash} from 'node:crypto'
import {verified, matches, quote, intent, gateway, checkoutURL, orderRef, resultState} from './bayarcash.mjs'
const sql=postgres(Deno.env.get('SUPABASE_DB_URL')!,{prepare:false,max:1,idle_timeout:10})
const refRE=/^BM[A-F0-9]{16}$/
const reject=(n=403)=>new Response('Unavailable',{status:n})
const json=(x:unknown)=>Response.json(x,{headers:{'Cache-Control':'no-store'}})
Deno.serve(async req=>{
 try{
 const url=new URL(req.url), op=url.searchParams.get('op')||'callback'
 if(req.method!=='POST')return reject(405)
 const auth=createHash('sha256').update(req.headers.get('x-bm-test')||'').digest('hex')
 if(op!=='callback' && auth!=='REPLACE_HASH')return reject()
 const type=req.headers.get('content-type')||''
 if(Number(req.headers.get('content-length'))>32000)return reject(413)
 const d=type.includes('multipart/form-data')||type.includes('urlencoded')?Object.fromEntries(await req.formData()):await req.json()
 if(JSON.stringify(d).length>16000)return reject(413)
 const [keys]=await sql`select decrypted_secret from vault.decrypted_secrets where name='bm_sandbox_v1'`
 if(!keys)return reject(503)
 const cfg=JSON.parse(keys.decrypted_secret)
 if(op==='start'){
   if(!/^[a-f0-9-]{36}$/.test(d.id)||!/^https:\/\/[a-z0-9.-]+$|^http:\/\/127\.0\.0\.1:38419$/.test(d.origin))return reject()
   const ref=orderRef(d.id),sen=quote(d)
   if(sen!==d.expected)return reject(409)
   await sql`insert into bm_sandbox.payments(ref,sen) values(${ref},${sen}) on conflict do nothing`
   const [row]=await sql`select * from bm_sandbox.payments where ref=${ref} and sen=${sen} and txn is null and created_at>now()-interval '23 hours'`
   if(!row)return reject(409)
   const body=intent(row,{...cfg,origin:d.origin})
   body.callback_url=Deno.env.get('SUPABASE_URL')+'/functions/v1/bm-fpx-sandbox'
   const pi=await gateway('payment-intents',cfg,body,d.id)
   const link=checkoutURL(pi,row)
   if(!/^pi_[\w-]+$/.test(pi.id))return reject(502)
   const saved=await sql`update bm_sandbox.payments set intent_id=${pi.id} where ref=${ref} and (intent_id is null or intent_id=${pi.id}) returning ref`
   return saved.length?json({url:link}):reject(409)
 }
 const hook=op==='callback'
 if(hook&&!verified(d,cfg.secret)){console.warn('sandbox format',type.split(';')[0],Object.keys(d).filter(k=>/^[a-z_]{1,30}$/.test(k)).join(','));return reject()}
 const ref=hook?d.order_number:d.ref
 if(!refRE.test(ref))return reject(400)
 const [row]=await sql`select * from bm_sandbox.payments where ref=${ref}`
 if(!row?.intent_id)return reject(409)
 if(hook&&!matches(d,row))return reject(409)
 const pi=await gateway('payment-intents/'+row.intent_id,cfg)
 if(pi.id!==row.intent_id||!matches(pi,row))return reject(409)
 const a=hook?pi.attempts?.find(t=>t.transaction_id===d.transaction_id):pi.attempts?.find(t=>String(t.status)==='3')??pi.attempts?.at(-1)
 let paid=!!row.txn
 if(a){
  const id=a.transaction_id
  if(!/^trx_[\w-]+$/.test(id))return reject(409)
  const t=await gateway('transactions/'+id,cfg)
  if(t.id!==id||!matches(t,row)||hook&&String(t.status)!==String(d.status))return reject(409)
  if(String(t.status)==='3'){
   if(pi.status!=='paid')return reject(503)
   const ok=await sql`update bm_sandbox.payments set txn=${id} where ref=${ref} and (txn is null or txn=${id}) returning ref`
   if(!ok.length)return reject(409)
   paid=true
  }
  await sql`insert into bm_sandbox.events(ref,txn,status,source) values(${ref},${id},${String(t.status)},${hook?'callback':'lookup'}) on conflict do nothing`
 }else if(hook)return reject(503)
 return hook?new Response('OK'):json({paid,state:resultState(pi,paid)})
 }catch(e){console.error('sandbox',e.name,e.code||'unavailable');return reject(502)}
})
