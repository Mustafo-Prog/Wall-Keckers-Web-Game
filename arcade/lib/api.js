import {maps,catalog,freeItems} from "./catalog.js";
import {authenticate,identity} from "./auth.js";
import {checkout,checkoutEnabled,stripeWebhook,cancelCheckout} from "./payments.js";

const fail=(error,status=400)=>Response.json({error},{status});
const wallet="(SELECT COALESCE(SUM(coins),0) FROM runs WHERE player=? AND finished IS NOT NULL) - (SELECT COALESCE(SUM(spent),0) FROM inventory WHERE player=?)";
async function profile(db,account,env){
  const id=account.player;
  const stats=await db.first("SELECT COUNT(*) AS runs,COALESCE(MAX(height),0) AS best FROM runs WHERE player=? AND finished IS NOT NULL",[id]);
  const {coins}=await db.first("SELECT "+wallet+" AS coins",[id,id]);
  const recent=await db.all("SELECT id,mode,map,height,coins,finished FROM runs WHERE player=? AND finished IS NOT NULL ORDER BY height DESC,finished DESC LIMIT 10",[id]);
  const selection=await db.first("SELECT skin,map FROM players WHERE id=?",[id]);
  const purchases=await db.all("SELECT item FROM inventory WHERE player=?",[id]);
  return {...stats,...selection,coins,recent,login:account.login,owned:[...new Set([...freeItems,...purchases.map(r=>r.item)])],payments:checkoutEnabled(env)};
}
export async function gameApi(request,db,env={},clientAddress="local"){
  const url=new URL(request.url);
  const action=url.pathname.split("/").filter(Boolean).pop();
  const post=request.method==="POST";
  if(action==="webhook"&&post)return stripeWebhook(request,db,env);
  if(post&&request.headers.get("origin")&&request.headers.get("origin")!==url.origin)return fail("Недопустимый источник.",403);
  if(post&&!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return fail("Нужен JSON.",415);
  const body=post?await request.json().catch(()=>null):null;
  if(post&&(!body||typeof body!=="object"||Array.isArray(body)))return fail("Неверный запрос.");
  if(post&&["register","login","logout"].includes(action))return authenticate(action,body,request,db,clientAddress);
  const account=await identity(request,db);
  if(!account){
    if(action==="profile"&&request.method==="GET")return Response.json({login:null},{headers:{"Cache-Control":"no-store"}});
    return fail("Войди с логином и паролем.",401);
  }
  const id=account.player;
  const snapshot=async()=>Response.json(await profile(db,account,env),{headers:{"Cache-Control":"no-store"}});
  if(action==="profile"&&request.method==="GET")return snapshot();
  if(!post)return fail("Метод недоступен.",405);
  if(action==="cancel-checkout")return cancelCheckout(db,id,body.order,env);
  if(action==="start"&&["classic","rush"].includes(body.mode)){
    const runId=crypto.randomUUID();
    const equipped=await db.first("SELECT map,skin FROM players WHERE id=?",[id]);
    await db.run("INSERT INTO runs(id,player,mode,map,started) VALUES (?,?,?,?,?)",[runId,id,body.mode,equipped.map,Date.now()]);
    return Response.json({runId,...equipped});
  }
  if(action==="finish"&&typeof body.runId==="string"){
    const run=await db.first("SELECT * FROM runs WHERE player=? AND id=?",[id,body.runId]);
    if(!run)return fail("Забег не найден.",404);
    if(run.finished!=null)return snapshot();
    const seconds=Math.max(1,(Date.now()-run.started)/1000);
    if(!Number.isInteger(body.height)||!Number.isInteger(body.coins)||body.height<0||body.coins<0||body.height>seconds*32+20||body.coins>seconds*12+8)return fail("Неверный результат.");
    await db.run("UPDATE runs SET finished=?,height=?,coins=? WHERE id=? AND player=? AND finished IS NULL",[Date.now(),body.height,body.coins*(run.mode==="rush"?2:1),run.id,id]);
    return snapshot();
  }
  const item=catalog.find(s=>s.id===(body.item??body.skin));
  if(!item)return fail("Предмет не найден.",404);
  const owned=()=>db.first("SELECT item FROM inventory WHERE player=? AND item=?",[id,item.id]);
  if(action==="checkout"){
    if(!item.price||await owned())return fail("Предмет уже есть в коллекции.",409);
    return checkout(db,id,item,env);
  }
  if(action==="buy"&&item.price){
    await db.run(`INSERT OR IGNORE INTO inventory(player,item,spent) SELECT ?,?,? WHERE (${wallet})>=?
      AND NOT EXISTS(SELECT 1 FROM orders WHERE player=? AND item=?)`,[id,item.id,item.price,id,id,item.price,id,item.id]);
    if(!await owned()){
      const order=await db.first("SELECT id FROM orders WHERE player=? AND item=?",[id,item.id]);
      return fail(order?"У предмета есть открытый платёж. Заверши его или дождись истечения срока.":"Недостаточно монет.",409);
    }
  }else if(!["equip","skin"].includes(action))return fail("Команда не найдена.",404);
  if(item.price&&!await owned())return fail("Сначала открой этот предмет.",403);
  const field=maps.some(m=>m.id===item.id)?"map":"skin";
  await db.run("UPDATE players SET "+field+"=? WHERE id=?",[item.id,id]);
  return snapshot();
}
