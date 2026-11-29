// Heights increase upwards. Drawing and collision detection use the same ledges.
export function createEngine(canvas, options) {
  const ctx = canvas.getContext("2d");
  const hero = new Image(); hero.src=options.sprite||"/art/knight.svg";
  const landscape=new Image();landscape.src=options.background||"/art/frost.svg";
  const coin = new Image(); coin.src="/art/coin.svg";
  let frame=0, last=0, accumulator=0, paused=false, over=false, held=false;
  let x=-61,y=14,vx=0,vy=0,wall=0,attached=null,airKick=true,ground=true;
  let camera=0, peak=0, collected=0, age=0, facing=1, next=0, shake=0;
  const ledges=[], tokens=[], particles=[];
  const rush=options.mode==="rush";
  const winter=options.map==="frost"&&!rush;
  let rotation=0,flipTime=0,flipDirection=1;
  const meters=16;
  const hazards=[];
  function spawn() {
    while(next*42 < camera+700) {
      const i=next++,side=i%2===0?1:-1;
      const forest=options.map==="forest",desert=options.map==="canyon";
      const edge=side*((forest?59:desert?72:66)+Math.sin(i*(forest?1.7:2.3))*11);
      const bottom=i*42+12+(forest?Math.round(6*Math.sin(i)):0);
      const type=i>6&&i%8===0?"spikes":i>7&&i%9===0?"rail":i>8&&i%7===0?"crumble":winter?"ice":"rock";
      const length=34+(i%4)*13;
      ledges.push({i,side,edge,origin:edge,base:bottom,length,bottom,top:bottom+length,type,timer:0});
      if(i>8&&i%11===0)hazards.push({y:bottom+28,x:0});
      tokens.push({x:edge-side*15,y:bottom+14,taken:false});
      if(rush) tokens.push({x:Math.sin(i)*26,y:bottom+31,taken:false});
    }
    while(ledges.length && ledges[0].top<camera-70) ledges.shift();
    while(tokens.length && tokens[0].y<camera-70) tokens.shift();
    while(hazards.length&&hazards[0].y<camera-70)hazards.shift();
  }
  function burst(px,py,color,n) {
    for(let i=0;i<n;i++) particles.push({x:px,y:py,vx:(Math.random()-.5)*80,vy:15+Math.random()*55,t:.23+Math.random()*.16,color});
  }
  function jump(){
    if(paused||over||held)return;
    held=true;
    if(ground||wall) {
      facing=wall?-wall:1; vx=facing*168; vy=224;
      ground=false; wall=0; attached=null;airKick=true;
    } else if(airKick) {
      facing*=-1;vx=facing*164;vy=198;airKick=false;flipTime=.44;flipDirection=facing;
    } else return;
    burst(x,y-8,"#ffdc9a",7);options.sound("jump");
  }
  function finish() {
    if(over)return;
    over=true;options.sound("end");options.end({height:Math.floor(peak/meters),coins:collected});
  }
  function tick(dt) {
    age+=dt;shake=Math.max(0,shake-dt*8);
    spawn();
    flipTime=Math.max(0,flipTime-dt);
    rotation=flipTime>0?flipDirection*(1-flipTime/.44)*Math.PI*2:0;
    for(const p of ledges)if(p.type==="rail"){
      const angle=Math.PI+.95*Math.sin(age*1.5+p.i);
      const bottom=p.base+Math.sin(angle)*18;
      if(p===attached)y+=bottom-p.bottom;
      p.bottom=bottom;p.top=bottom+p.length;p.edge=p.origin+p.side*(18+Math.cos(angle)*18);
    }
    for(const hazard of hazards){
      hazard.x=Math.sin(age*1.6+hazard.y)*29;
      if(Math.hypot(x-hazard.x,y-hazard.y)<12){finish();return;}
    }
    const oldX=x,oldY=y;
    if(wall){
      x=attached.edge-wall*7;
      attached.timer+=dt;
      y-=dt*(attached.type==="ice"?30:15);
      if(attached.type==="spikes"&&Math.abs(y-(attached.top+attached.bottom)/2)<7){finish();return;}
      if(y+6<attached.bottom || (attached.type==="crumble"&&attached.timer>.68)){
        if(attached.type==="crumble"){attached.broken=true;burst(x,y,"#efb385",10);}
        vx=-wall*12;wall=0;vy=-35;attached=null;
      }
    } else if(!ground) {
      vy-=(held&&vy>0?317:458)*dt;x+=vx*dt;y+=vy*dt;
      for(const p of ledges) {
        if(p.broken||p.top<y-10||p.bottom>y+8)continue;
        const edge=p.edge-p.side*7;
        if(vx*p.side>0 && oldX*p.side<=edge*p.side+.1 && x*p.side>=edge*p.side) {
          if(p.type==="spikes"&&Math.abs(y-(p.top+p.bottom)/2)<8){finish();return;}
          x=edge;vx=0;vy=0;wall=p.side;attached=p;airKick=true;facing=-wall;flipTime=0;
          burst(x,y-5,"#e7a376",5);shake=.4;break;
        }
        if(vy<0 && oldY-8>=p.top && y-8<=p.top && x*p.side>=p.edge*p.side-1 && x*p.side<=p.edge*p.side+8){
          x=edge;wall=p.side;attached=p;y=p.top+6;vx=vy=0;airKick=true;facing=-wall;break;
        }
      }
    }
    for(const t of tokens) {
      if(!t.taken && Math.abs(x-t.x)<13 && Math.abs(y-t.y)<14) {
        t.taken=true;collected++;burst(t.x,t.y,"#ffef77",7);options.sound("coin");
      }
    }
    peak=Math.max(peak,y-14);camera=Math.max(camera,y-155);
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.t-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=100*dt;if(p.t<=0)particles.splice(i,1);}
    options.hud(Math.floor(peak/meters),collected*(rush?2:1));
    if(y<camera-18 || Math.abs(x)>195)finish();
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    const scale=Math.min(h/430,w/258)*ratio;
    ctx.imageSmoothingEnabled=false;
    if(landscape.complete&&landscape.naturalWidth){
      const tileHeight=canvas.height;
      const offset=Math.floor(camera*scale*.35)%tileHeight;
      ctx.drawImage(landscape,0,offset,canvas.width,tileHeight);
      if(offset)ctx.drawImage(landscape,0,offset-tileHeight,canvas.width,tileHeight);
    }
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height-13*scale);
    ctx.imageSmoothingEnabled=false;
    const sy=v=>Math.round(camera-v);
    const rect=(col,a,b,c,d)=>{ctx.fillStyle=col;ctx.fillRect(Math.round(a),Math.round(b),c,d);};
    const halfWidth=canvas.width/scale/2;
    if(winter){
      for(let i=0;i<38;i++){
        const xx=(i*97+Math.sin(age+i)*4)%(halfWidth*2)-halfWidth;
        const yy=(i*61+age*(6+i%5)+camera*.35)%550;
        rect(i%3?"#d4f7fb":"#fff",xx,-550+yy,i%3===0?2:1,1.4);
      }
    }
    for(let checkpoint=Math.max(1,Math.floor(camera/(10*meters)));checkpoint*10*meters<camera+700;checkpoint++){
      const line=sy(checkpoint*10*meters+14),post=checkpoint%2?-68:68;
      for(let j=-halfWidth;j<halfWidth;j+=7){rect("#172733",j,line,6,2);rect("#ffd742",j+1,line,4,1);}
      rect("#523b20",post-2,line-15,4,18);rect("#ffa734",post-1,line-13,2,15);rect("#e64c95",post+2,line-15,7,4);
      ctx.font="bold 11px monospace";ctx.textAlign="right";ctx.lineWidth=2;ctx.strokeStyle="#26232b";ctx.strokeText(String(checkpoint*10),post-4,line-3);ctx.fillStyle="#ffda42";ctx.fillText(String(checkpoint*10),post-4,line-3);
    }
    for(const p of ledges){
      if(p.broken||p.bottom>camera+700)continue;
      const top=sy(p.top),height=p.top-p.bottom,width=7;
      const left=p.side===1?p.edge:p.edge-width;
      const icy=winter&&!["rail","crumble"].includes(p.type);
      if(p.type==="rail"){
        const railX=p.origin+p.side*18,railY=sy(p.base+p.length/2);
        const angle=p.side===1?Math.PI:0;
        ctx.beginPath();ctx.arc(railX,railY,18,angle-.95,angle+.95);ctx.strokeStyle="#da9a30";ctx.lineWidth=1;ctx.stroke();
      }
      rect("#1f3340",left-1,top-1,width+2,height+2);
      rect(icy?"#8aebf6":p.type==="rail"?"#ed9b28":"#c88c54",left,top,width,height);
      rect(icy?"#eaffff":"#ffcb83",left+1,top+1,2,height-2);
      for(let j=4;j<height-4;j+=10){rect(icy?"#fff":"#935d37",left+2,top+j+2,2,3);rect(icy?"#fff":"#935d37",left+4,top+j,2,3);}
      if(p.type==="spikes"){
        const mid=sy((p.top+p.bottom)/2);
        for(let j=-8;j<9;j+=6){
          for(let k=0;k<5;k++)rect(k===0?"#3b2331":"#ed4044",p.edge-p.side*(k+1),mid+j+k/2,2,6-k);
        }
      }
      if(options.map==="forest"&&p.type==="rock")rect("#96d76d",left-1,top,width+2,3);
    }
    if(camera<25){rect("#6f3e42",-87,sy(5),48,9);rect("#ffc17e",-89,sy(7),52,4);}
    if(peak<220){
      ctx.font="bold 8px Arial";ctx.fillStyle="#153448";ctx.textAlign="center";
      ctx.fillText("Удерживай для высокого прыжка",0,sy(66));
      ctx.fillText("Нажми в воздухе для сальто",0,sy(175));
    }
    for(const hazard of hazards){
      ctx.save();ctx.translate(hazard.x,sy(hazard.y));ctx.rotate(age*2);
      for(let i=0;i<4;i++){rect("#3d2632",-3,-9,6,5);rect("#fe5351",-1,-11,3,6);ctx.rotate(Math.PI/2);}
      rect("#f4b234",-4,-4,8,8);ctx.restore();
    }
    for(const t of tokens)if(!t.taken&&t.y<camera+700){
      if(coin.complete&&coin.naturalWidth)ctx.drawImage(coin,t.x-4,sy(t.y)-5+Math.sin(age*4+t.y)*.8,8,10);
    }
    for(const p of particles)rect(p.color,p.x,sy(p.y),2,2);
    ctx.save();ctx.translate(Math.round(x),sy(y));ctx.scale(facing,1);
    ctx.rotate(flipTime>0?rotation*facing:!ground&&!wall?(vy>0?-.14:.14):wall?-.08:0);ctx.filter=options.filter||"none";
    if(hero.complete&&hero.naturalWidth)ctx.drawImage(hero,-12,-13,24,24);
    ctx.restore();
  }
  function loop(now) {
    if(!paused&&!over){
      accumulator+=last?Math.min((now-last)/1000,.05):0;
      while(accumulator>=1/120&&!over){tick(1/120);accumulator-=1/120;}
    }
    last=now;draw();if(!over)frame=requestAnimationFrame(loop);
  }
  spawn();frame=requestAnimationFrame(loop);
  return {jump,release(){held=false;},pause(value){paused=value;held=false;},stop(){over=true;cancelAnimationFrame(frame);},finish};
}
