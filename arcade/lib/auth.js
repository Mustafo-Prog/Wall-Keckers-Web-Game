const encoder = new TextEncoder();
const ttl = 30 * 24 * 60 * 60;
const hex = bytes => Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const digest = async value => hex(await crypto.subtle.digest("SHA-256",encoder.encode(value)));
const error = (message,status) => Response.json({error:message},{status});

function cookie(request,name) {
  const field = (request.headers.get("cookie") || "").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="));
  return field?.slice(name.length+1);
}
function sessionCookie(request,token,maxAge) {
  const secure = new URL(request.url).protocol==="https:" ? "; Secure" : "";
  return "wk_session="+token+"; HttpOnly; Path=/; SameSite=Lax; Max-Age="+maxAge+secure;
}
async function verifier(password,salt) {
  const key = await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  // Each PBKDF2 invocation fits the per-call iteration limit of the Worker runtime.
  let material=encoder.encode(salt);
  for(let pass=0;pass<6;pass++) {
    material=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt:material,iterations:100000,hash:"SHA-256"},key,256));
  }
  return hex(material);
}
async function allowed(db,bucket,limit,now){
  const row=await db.first(`INSERT INTO auth_limits(bucket,count,expires) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count`,[bucket,now+900000,now,now]);
  return row.count<=limit;
}
export async function identity(request,db) {
  const token=cookie(request,"wk_session");
  if(!token || !/^[a-f0-9]{64}$/.test(token))return null;
  return db.first("SELECT a.player,a.login FROM sessions s JOIN accounts a ON a.player=s.player WHERE s.digest=? AND s.expires>?",[await digest(token),Date.now()]);
}
export async function authenticate(action,body,request,db,clientAddress) {
  if(action==="logout"){
    const token=cookie(request,"wk_session");
    if(token)await db.run("DELETE FROM sessions WHERE digest=?",[await digest(token)]);
    return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(request,"",0)}});
  }
  const login=typeof body.login==="string"?body.login.trim():"";
  const password=body.password;
  if(!/^[a-z\d_]{3,24}$/i.test(login)||typeof password!=="string"||password.length<8||password.length>128){
    return error("Логин — 3–24 латинских буквы, цифры или _. Пароль — 8–128 символов.",400);
  }
  const now=Date.now();
  await db.run("DELETE FROM auth_limits WHERE expires<=?",[now]);
  const addressKey=action+":"+await digest(clientAddress||"local");
  if(!await allowed(db,addressKey,action==="register"?20:90,now))return error("Слишком много попыток. Повтори через 15 минут.",429);
  const loginKey="login:"+login.toLowerCase();
  if(action==="login"&&!await allowed(db,loginKey,15,now))return error("Слишком много попыток. Повтори через 15 минут.",429);
  let account=await db.first("SELECT * FROM accounts WHERE login=?",[login]);
  let player;
  const token=random(32);
  const statements=[];
  if(action==="register"){
    if(account)return error("Этот логин уже занят.",409);
    const legacy=cookie(request,"wk_player");
    const guest=legacy&&await db.first("SELECT id FROM players WHERE id=? AND NOT EXISTS(SELECT 1 FROM accounts WHERE player=players.id)",[legacy]);
    player=guest?.id||crypto.randomUUID();
    if(!guest)statements.push(["INSERT INTO players(id,skin) VALUES (?,'knight')",[player]]);
    const salt=random(20);
    statements.push(["INSERT INTO accounts(player,login,salt,verifier) VALUES (?,?,?,?)",[player,login,salt,await verifier(password,salt)]]);
  }else{
    const actual=await verifier(password,account?.salt||"0".repeat(40));
    let diff=0;
    const expected=account?.verifier||"0".repeat(64);
    for(let i=0;i<expected.length;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
    if(!account||diff)return error("Неверный логин или пароль.",401);
    player=account.player;
    statements.push(["DELETE FROM auth_limits WHERE bucket=?",[loginKey]]);
  }
  statements.push(["DELETE FROM sessions WHERE expires<=?",[now]],["INSERT INTO sessions(digest,player,expires) VALUES (?,?,?)",[await digest(token),player,now+ttl*1000]]);
  try{await db.batch(statements);}catch(err){
    if(action==="register"&&/unique|constraint/i.test(String(err)))return error("Логин или профиль уже зарегистрирован.",409);
    throw err;
  }
  return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(request,token,ttl)}});
}
