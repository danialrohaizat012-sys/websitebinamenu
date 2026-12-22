import {Buffer} from 'node:buffer';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';

export function orderRef(id) {
  return 'BM'+createHash('sha256').update(id).digest('hex').slice(0,16).toUpperCase();
}
const prices = {Lite:2900, Smart:6900, Pro:9900};
export function quote({outlets,ship}) {
  if (!Array.isArray(outlets) || !outlets.length || outlets.length>20) throw Error('outlets');
  let cards=0, total=0;
  for(const {plan,qty,pos} of outlets) {
    if(typeof plan!=='string'|| !Object.hasOwn(prices,plan) || !Number.isInteger(qty) ||
       qty<0 || qty>200 || typeof pos!=='boolean') throw Error('selection');
    cards+=qty;
    total+=prices[plan]+2000*qty+(pos?5000:0);
  }
  if(cards && !['0','8','15'].includes(ship)) throw Error('delivery');
  return total + (cards ? Number(ship)*100 : 0);
}

const callbackFields='record_type transaction_id exchange_reference_number exchange_transaction_id order_number currency amount payer_name payer_email payer_bank_name status status_description datetime'.split(' ');
export function sign(data,fields,secret) {
  const values=[...fields].sort().map(k=>String(data[k]??'').trim());
  return createHmac('sha256',secret).update(values.join('|')).digest('hex');
}
export function intent(order,cfg) {
  const data={payment_channel:1,order_number:order.ref,amount:(order.sen/100).toFixed(2),
    payer_name:'BinaMenu QA',payer_email:'qa@example.com'};
  return {...data,checksum:sign(data,Object.keys(data),cfg.secret),portal_key:cfg.portal,
    callback_url:cfg.origin+'/api/bayarcash',
    return_url:cfg.origin+'/api/bayarcash'};
}
export function verified(d,secret) {
  if(d.record_type!=='transaction'|| !/^trx_[a-zA-Z0-9_-]+$/.test(d.transaction_id) ||
     !/^[a-f0-9]{64}$/.test(d.checksum) || typeof d.checksum!=='string')return false;
  const valid=amount=>timingSafeEqual(Buffer.from(d.checksum),Buffer.from(sign({...d,amount},callbackFields,secret)));
  return valid(d.amount)||(typeof d.amount==='number' && valid(d.amount.toFixed(2)));
}
export function matches(d,row) {
  return d.order_number===row.ref && d.currency==='MYR' &&
    /^\d+(\.\d{1,2})?$/.test(String(d.amount)) && Math.round(Number(d.amount)*100)===row.sen;
}
export async function gateway(path,cfg,body,key) {
  const headers={Authorization:'Bearer '+cfg.token,Accept:'application/json'};
  if(body)Object.assign(headers,{'Content-Type':'application/json','Idempotency-Key':key});
  const response=await fetch('https://api.console.bayarcash-sandbox.com/v3/'+path,
    {headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('gateway');
  return response.json();
}
export function checkoutURL(payment,row){
  const u=new URL(payment.url);
  if (u.origin!=='https://console.bayarcash-sandbox.com'||u.username||u.password||
      !u.pathname.startsWith('/payment-intent/')||!matches({...payment,currency:payment.currency??'MYR'},row))throw Error('intent');
  return u.href;
}

export function resultState(pi,paid) {
  if(paid)return 'paid';
  if(['cancelled','expired'].includes(pi.status))return 'failed';
  const attempts=pi.attempts;
  return Array.isArray(attempts)&&attempts.length>0&&attempts.every(a=>['2','4','5'].includes(String(a.status)))?'failed':'pending';
}
