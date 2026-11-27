import {spawnSync} from "node:child_process";
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import compiler from "next/dist/compiled/webpack/webpack.js";
const build = spawnSync(process.execPath,["node_modules/next/dist/bin/next","build","--webpack"],{stdio:"inherit",env:{...process.env,ARCADE_EXPORT:"1",NEXT_TELEMETRY_DISABLED:"1"}});
if(build.status!==0) process.exit(build.status??1);
const assets={};
function collect(relative="") {
  for(const entry of readdirSync(path.join("out",relative),{withFileTypes:true})){
    const file=path.posix.join(relative,entry.name);
    if(entry.isDirectory())collect(file);
    else assets["/"+file]=readFileSync(path.join("out",file),"utf8");
  }
}
collect();
mkdirSync(".sites-runtime",{recursive:true});
writeFileSync(".sites-runtime/assets.json",JSON.stringify(assets));
await new Promise((resolve,reject)=>compiler.webpack({
  mode:"production",target:"webworker",entry:path.resolve("server/worker.js"),
  experiments:{outputModule:true},
  output:{path:path.resolve("dist/server"),filename:"index.js",library:{type:"module"},clean:true},
  optimization:{minimize:false}
},(error,stats)=>error||stats.hasErrors()?reject(error||new Error(stats.toString({errors:true}))):resolve()));
