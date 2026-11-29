import {gameApi} from "../../../lib/api.js";
import {localDatabase} from "../../../server/local.js";

export const config={api:{bodyParser:false}};
export default async function handler(req,res) {
  const protocol = req.socket.encrypted || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  let length=0;
  const chunks=[];
  for await(const chunk of req){
    length+=chunk.length;
    if(length>128*1024)return res.status(413).json({error:"Слишком большой запрос."});
    chunks.push(chunk);
  }
  const request = new Request(protocol+"://"+req.headers.host+req.url, {
    method:req.method, headers:req.headers,
    body:req.method==="POST"?Buffer.concat(chunks):undefined
  });
  const response = await gameApi(request,localDatabase(),process.env,req.socket.remoteAddress);
  response.headers.forEach((value,key)=>res.setHeader(key,value));
  res.setHeader("Cache-Control","no-store");
  res.status(response.status).send(await response.text());
}
