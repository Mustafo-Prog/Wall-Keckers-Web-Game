import { skins } from "./catalog.js";

const fail = (error, status = 400) => Response.json({ error }, {status});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function profile(db, id) {
  const stats = await db.first("SELECT COUNT(*) AS runs, COALESCE(MAX(height),0) AS best, COALESCE(SUM(coins),0) AS coins FROM runs WHERE player=? AND finished IS NOT NULL", [id]);
  const recent = await db.all("SELECT id, mode, height, coins, finished FROM runs WHERE player=? AND finished IS NOT NULL ORDER BY height DESC, finished DESC LIMIT 10", [id]);
  const {skin} = await db.first("SELECT skin FROM players WHERE id=?", [id]);
  return {...stats, skin, recent};
}
export async function gameApi(request, db) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (request.method === "POST" && origin && new URL(origin).host !== url.host) return fail("Недопустимый источник.",403);
  let id = (request.headers.get("cookie") || "").match(/(?:^|;\s*)wk_player=([^;]+)/)?.[1];
  const exists = id && uuid.test(id) && await db.first("SELECT id FROM players WHERE id=?", [id]);
  const action = url.pathname.split("/").filter(Boolean).pop();
  if (request.method === "GET" && action === "profile") {
    if (!exists) {
      id = crypto.randomUUID();
      await db.run("INSERT INTO players(id) VALUES (?)", [id]);
    }
    const secure = url.protocol === "https:" ? "; Secure" : "";
    return Response.json(await profile(db,id), {headers: {"Cache-Control":"no-store", "Set-Cookie":"wk_player="+id+"; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000"+secure}});
  }
  if (!exists) return fail("Обновите страницу, чтобы загрузить профиль.",401);
  if (request.method !== "POST") return fail("Метод недоступен.",405);
  const body = await request.json().catch(()=>null);
  if (!body || typeof body !== "object") return fail("Неверный формат запроса.");
  if (action === "start" && ["classic","rush"].includes(body.mode)) {
    const runId = crypto.randomUUID();
    await db.run("INSERT INTO runs(id,player,mode,started) VALUES (?,?,?,?)",[runId,id,body.mode,Date.now()]);
    return Response.json({runId});
  }
  if (action === "finish" && uuid.test(body.runId)) {
    const run = await db.first("SELECT * FROM runs WHERE player=? AND id=?", [id,body.runId]);
    if (!run) return fail("Забег не найден.",404);
    if (run.finished != null) return Response.json(await profile(db,id));
    const seconds = Math.max(1,(Date.now()-run.started)/1000);
    if (!Number.isInteger(body.height) || !Number.isInteger(body.coins) || body.height<0 || body.coins<0 || body.height>seconds*32+20 || body.coins>seconds*12+8) return fail("Неверный результат забега.");
    await db.run("UPDATE runs SET finished=?,height=?,coins=? WHERE id=? AND player=? AND finished IS NULL", [Date.now(),body.height,body.coins*(run.mode==="rush"?2:1),run.id,id]);
    return Response.json(await profile(db,id));
  }
  if (action === "skin") {
    const selected = skins.find(s=>s.id===body.skin);
    const p = await profile(db,id);
    if (!selected || selected.target>p.best) return fail("Персонаж ещё не открыт.",403);
    await db.run("UPDATE players SET skin=? WHERE id=?", [selected.id,id]);
    return Response.json({...p,skin:selected.id});
  }
  return fail("Команда не найдена.",404);
}
