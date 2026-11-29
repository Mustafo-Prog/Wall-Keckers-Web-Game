import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

export function localDatabase() {
  if (globalThis.wallKickersDatabase) return globalThis.wallKickersDatabase;
  const dir = process.env.WALL_KICKERS_DATA || path.join(process.cwd(),".data");
  mkdirSync(dir,{recursive:true});
  const sql = new DatabaseSync(path.join(dir,"arcade.sqlite"));
  sql.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
  try {
    if (!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='players'").get()) {
      sql.exec(readFileSync(path.join(process.cwd(),"drizzle","0000_arcade.sql"),"utf8"));
    }
    if (!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='accounts'").get()) {
      sql.exec(readFileSync(path.join(process.cwd(),"drizzle","0001_accounts_shop.sql"),"utf8"));
    }
    sql.exec("COMMIT");
  } catch (error) { sql.exec("ROLLBACK"); throw error; }
  return globalThis.wallKickersDatabase = {
    first: (query,values)=>sql.prepare(query).get(...values),
    all: (query,values)=>sql.prepare(query).all(...values),
    run: (query,values)=>sql.prepare(query).run(...values),
    batch(statements) {
      sql.exec("BEGIN IMMEDIATE");
      try {
        for(const [query,values] of statements)sql.prepare(query).run(...values);
        sql.exec("COMMIT");
      } catch(error){sql.exec("ROLLBACK"); throw error;}
    }
  };
}
