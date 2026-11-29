import {gameApi} from "../lib/api.js";
import assets from "../.sites-runtime/assets.json";

const contentTypes={html:"text/html",svg:"image/svg+xml",js:"text/javascript",css:"text/css"};
function serveAsset(request,path) {
  const key=path==="/"?"/index.html":path;
  const found=Object.hasOwn(assets,key);
  const file=found?key:"/404.html";
  const type=contentTypes[file.split(".").pop()] || "text/plain";
  return new Response(request.method==="HEAD"?null:assets[file],{status:found?200:404,headers:{
    "Content-Type":type+"; charset=utf-8",
    "Cache-Control":key.startsWith("/_next/static/")?"public, max-age=31536000, immutable":"no-cache"
  }});
}
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if (!path.startsWith("/api/game/")) return serveAsset(request,path);
    const query = (sql,params)=>env.DB.prepare(sql).bind(...params);
    const db = {
      first:(sql,params)=>query(sql,params).first(),
      all:async(sql,params)=>(await query(sql,params).all()).results,
      run:(sql,params)=>query(sql,params).run(),
      batch:statements=>env.DB.batch(statements.map(([sql,params])=>query(sql,params)))
    };
    return gameApi(request,db,env,request.headers.get("cf-connecting-ip")||"unknown");
  }
};
