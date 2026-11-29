import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createHmac,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {gameApi} from "../lib/api.js";

function storage(){
  const sql=new DatabaseSync(":memory:");
  const migrate=name=>sql.exec(readFileSync(new URL("../drizzle/"+name+".sql",import.meta.url),"utf8"));
  migrate("0000_arcade");
  const db={
    first:(q,p)=>sql.prepare(q).get(...p),all:(q,p)=>sql.prepare(q).all(...p),run:(q,p)=>sql.prepare(q).run(...p),
    batch(statements){
      sql.exec("BEGIN");
      try{for(const [q,p] of statements)db.run(q,p);sql.exec("COMMIT");}
      catch(error){sql.exec("ROLLBACK");throw error;}
    }
  };
  return {db,migrate,sql};
}
function client(db,env={}){
  return (action,body,cookie="")=>gameApi(new Request("https://game.test/api/game/"+action,{
    method:body?"POST":"GET",headers:{cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined
  }),db,env);
}
const session=response=>response.headers.get("set-cookie").split(";")[0];

test("guest migration, two devices, shared purchases and independent logout",async()=>{
  const {db,migrate,sql}=storage(),guest=randomUUID();
  db.run("INSERT INTO players(id) VALUES (?)",[guest]);
  db.run("INSERT INTO runs(id,player,mode,started,finished,height,coins) VALUES (?,?,?,?,?,?,?)",[randomUUID(),guest,"classic",1,2,34,62]);
  migrate("0001_accounts_shop");
  const call=client(db),credentials={login:"Test_Rider",password:randomUUID()};
  assert.equal((await call("start",{mode:"classic"})).status,401);
  const first=session(await call("register",credentials,"wk_player="+guest));
  assert.equal((await call("register",credentials)).status,409);
  assert.equal((await call("login",{...credentials,password:"incorrect-password"})).status,401);
  const second=session(await call("login",{...credentials,login:"test_rider"}));
  assert.notEqual(first,second);
  const migrated=await (await call("profile",null,second)).json();
  assert.equal(migrated.best,34);assert.equal(migrated.coins,62);assert.ok(migrated.owned.includes("mint"));
  assert.equal((await call("equip",{item:"forest"},first)).status,403);
  await Promise.all([call("buy",{item:"forest"},first),call("buy",{item:"forest"},second)]);
  const shared=await (await call("profile",null,first)).json();
  assert.equal(shared.map,"forest");assert.equal(shared.coins,27);
  assert.equal((await call("buy",{item:"gold"},first)).status,409);
  const run=await (await call("start",{mode:"rush"},second)).json();
  assert.equal(run.map,"forest");
  for(let i=0;i<2;i++)assert.equal((await (await call("finish",{runId:run.runId,height:2,coins:2},second)).json()).coins,31);
  await call("logout",{},first);
  assert.equal((await (await call("profile",null,first)).json()).login,null);
  assert.equal((await (await call("profile",null,second)).json()).login,credentials.login);
  assert.equal((await (await call("profile",null,"wk_player="+guest)).json()).login,null);
  sql.close();
});

test("checkout grants the ordered item exactly once after a signed paid event",async t=>{
  const {db,migrate,sql}=storage();migrate("0001_accounts_shop");
  const env={GAME_PUBLIC_URL:"https://game.test",STRIPE_SECRET_KEY:"local-test",STRIPE_WEBHOOK_SECRET:"test-signature"};
  const call=client(db,env),cookie=session(await call("register",{login:"Tester",password:randomUUID()}));
  let order;
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url,"https://api.stripe.com/v1/checkout/sessions");
    order=options.body.get("client_reference_id");assert.equal(options.body.get("line_items[0][price_data][unit_amount]"),"99");
    return Response.json({id:"cs_mock",url:"https://checkout.stripe.com/mock"});
  });
  assert.equal((await call("checkout",{item:"forest"},cookie)).status,200);
  const payload={type:"checkout.session.completed",data:{object:{id:"cs_mock",metadata:{order},client_reference_id:order,mode:"payment",payment_status:"paid",currency:"usd",amount_total:99}}};
  const text=JSON.stringify(payload),stamp=Math.floor(Date.now()/1000);
  const signature=createHmac("sha256",env.STRIPE_WEBHOOK_SECRET).update(stamp+"."+text).digest("hex");
  const deliver=sig=>gameApi(new Request("https://game.test/api/game/webhook",{method:"POST",headers:{"stripe-signature":"t="+stamp+",v1="+sig},body:text}),db,env);
  assert.equal((await deliver("invalid")).status,400);
  assert.ok(!(await (await call("profile",null,cookie)).json()).owned.includes("forest"));
  await deliver(signature);await deliver(signature);
  const p=await (await call("profile",null,cookie)).json();
  assert.equal(p.owned.filter(item=>item==="forest").length,1);
  assert.equal(p.coins,0);sql.close();
});
