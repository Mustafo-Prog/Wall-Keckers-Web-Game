import {catalog} from "./catalog.js";
const fail=(error,status)=>Response.json({error},{status});
export const checkoutEnabled=env=>Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.GAME_PUBLIC_URL);

export async function checkout(db,player,item,env){
  if(!checkoutEnabled(env))return fail("Денежная оплата пока не подключена.",503);
  const order=await db.first(`INSERT INTO orders(id,player,item,cents) SELECT ?,?,?,?
    WHERE NOT EXISTS(SELECT 1 FROM inventory WHERE player=? AND item=?)
    ON CONFLICT(player,item) DO UPDATE SET item=excluded.item RETURNING id,cents`,[crypto.randomUUID(),player,item.id,item.cents,player,item.id]);
  if(!order)return fail("Предмет уже есть в коллекции.",409);
  const base=new URL("/",env.GAME_PUBLIC_URL).href;
  const form=new URLSearchParams({mode:"payment","payment_method_types[0]":"card",
    success_url:base+"?purchase=return&item="+item.id,cancel_url:base+"?purchase=cancel&order="+order.id,
    "line_items[0][price_data][currency]":"usd","line_items[0][price_data][unit_amount]":String(order.cents),
    "line_items[0][price_data][product_data][name]":item.name,"line_items[0][quantity]":"1",
    client_reference_id:order.id,"metadata[order]":order.id});
  try{
    const response=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{
      Authorization:"Bearer "+env.STRIPE_SECRET_KEY,"Idempotency-Key":order.id
    },body:form,signal:AbortSignal.timeout(10000)});
    const session=await response.json();
    if(response.ok&&session.url){
      await db.run("UPDATE orders SET provider_id=? WHERE id=?",[session.id,order.id]);
      return Response.json({url:session.url});
    }
    if(response.status>=400&&response.status<500&&response.status!==409&&response.status!==429)await db.run("DELETE FROM orders WHERE id=?",[order.id]);
  }catch{}
  return fail("Не удалось открыть оплату. Попробуй позже.",502);
}
export async function cancelCheckout(db,player,id,env){
  if(typeof id!=="string"||!checkoutEnabled(env))return fail("Неизвестный платёж.",400);
  const order=await db.first("SELECT provider_id FROM orders WHERE player=? AND id=?",[player,id]);
  if(!order?.provider_id)return Response.json({ok:true});
  const base="https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(order.provider_id);
  const headers={Authorization:"Bearer "+env.STRIPE_SECRET_KEY};
  const expired=await fetch(base+"/expire",{method:"POST",headers,signal:AbortSignal.timeout(10000)});
  if(!expired.ok){
    const response=await fetch(base,{headers,signal:AbortSignal.timeout(10000)});
    if(!response.ok||(await response.json()).status!=="expired")return fail("Статус платежа ещё уточняется.",409);
  }
  await db.run("DELETE FROM orders WHERE player=? AND id=?",[player,id]);
  return Response.json({ok:true});
}

export async function stripeWebhook(request,db,env) {
  if(!env.STRIPE_WEBHOOK_SECRET)return fail("Оплата отключена.",503);
  const text=await request.text();
  const parts=(request.headers.get("stripe-signature")||"").split(",");
  const stamp=parts.find(s=>s.startsWith("t="))?.slice(2);
  if(!/^\d+$/.test(stamp||"")||Math.abs(Date.now()/1000-Number(stamp))>300)return fail("Неверная подпись.",400);
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",enc.encode(env.STRIPE_WEBHOOK_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  const signatures=parts.filter(s=>/^v1=[0-9a-f]{64}$/.test(s));
  const matches=await Promise.all(signatures.map(s=>crypto.subtle.verify("HMAC",key,Uint8Array.from(s.slice(3).match(/../g),v=>parseInt(v,16)),enc.encode(stamp+"."+text))));
  if(!matches.includes(true))return fail("Неверная подпись.",400);
  let event;
  try{event=JSON.parse(text);}catch{return fail("Некорректное сообщение.",400);}
  if(["checkout.session.completed","checkout.session.expired"].includes(event.type)){
    const session=event.data.object;
    const orderId=session.metadata?.order;
    if(!orderId||session.client_reference_id!==orderId)return Response.json({ok:true});
    const order=await db.first("SELECT * FROM orders WHERE id=?",[orderId]);
    if(order&&event.type==="checkout.session.expired")await db.run("DELETE FROM orders WHERE id=?",[orderId]);
    else if(order&&session.payment_status==="paid"&&session.mode==="payment"&&session.currency==="usd"&&session.amount_total===order.cents&&catalog.some(i=>i.id===order.item)){
      await db.batch([["INSERT OR IGNORE INTO inventory(player,item) VALUES (?,?)",[order.player,order.item]],["DELETE FROM orders WHERE id=?",[orderId]]]);
    }
  }
  return Response.json({ok:true});
}
