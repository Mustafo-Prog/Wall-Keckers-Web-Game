import {gameApi} from "../../../lib/api.js";
import {localDatabase} from "../../../server/local.js";

export default async function handler(req,res) {
  const protocol = req.socket.encrypted || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  const request = new Request(protocol+"://"+req.headers.host+req.url, {
    method:req.method, headers:req.headers,
    body:req.method==="POST"?JSON.stringify(req.body):undefined
  });
  const response = await gameApi(request, localDatabase());
  response.headers.forEach((value,key)=>res.setHeader(key,value));
  res.setHeader("Cache-Control","no-store");
  res.status(response.status).send(await response.text());
}
