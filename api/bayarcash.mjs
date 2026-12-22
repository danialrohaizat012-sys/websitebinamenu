export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 const {BC_MODE,VERCEL_ENV,BC_ORIGIN,BC_QA_KEY}=process.env
 const enabled=BC_MODE==='sandbox' && VERCEL_ENV!=='production' && !!BC_QA_KEY && !!BC_ORIGIN
 const op=req.query.op
 if(op==='mode')return res.json({sandbox:enabled})
 if(!enabled)return res.status(503).end()
 if(!op&&req.method==='GET'&&/^BM[A-F0-9]{16}$/.test(req.query.order_number))
   return res.redirect(303,'/checkout.html?test='+req.query.order_number)
 const start=op==='start'&&req.method==='POST'&&req.headers.origin===BC_ORIGIN&&req.headers['content-type']?.startsWith('application/json')
 if(!start&&!(op==='status'&&req.method==='GET'&&/^BM[A-F0-9]{16}$/.test(req.query.ref)))return res.status(403).end()
 const {id,expected,outlets,ship}=req.body||{}
 try{
 const r=await fetch('https://uqwmmlsjhuhgdqbyrkux.supabase.co/functions/v1/bm-fpx-sandbox?op='+op,{
 method:'POST',headers:{'Content-Type':'application/json','x-bm-test':BC_QA_KEY},redirect:'error',
 body:JSON.stringify(start?{id,expected,outlets,ship,origin:BC_ORIGIN}:{ref:req.query.ref}),signal:AbortSignal.timeout(24000)})
 if(!r.ok)return res.status(r.status).end()
 return res.json(await r.json())
 }catch{return res.status(502).end()}
}
