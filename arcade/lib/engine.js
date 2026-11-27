// Heights increase upwards. Drawing and collision detection use the same ledges.
export function createEngine(canvas, options) {
  const ctx = canvas.getContext("2d");
  const hero = new Image(); hero.src="/art/monkey.svg";
  const coin = new Image(); coin.src="/art/coin.svg";
  let frame=0, last=0, accumulator=0, paused=false, over=false, held=false;
  let x=-61,y=14,vx=0,vy=0,wall=0,attached=null,airKick=true,ground=true;
  let camera=0, peak=0, collected=0, age=0, facing=1, next=0, shake=0;
  const ledges=[], tokens=[], particles=[];
  const rush=options.mode==="rush";
  function spawn() {
    while(next*42 < camera+370) {
      const i=next++,side=i%2===0?1:-1,edge=side*(70+Math.sin(i*2.3)*11);
      const bottom=i*42+12;
      const type=i>6&&i%9===0?"spikes":i>4&&i%6===0?"ice":i>8&&i%7===0?"crumble":"rock";
      ledges.push({i,side,edge,bottom,top:bottom+31+(i%3)*4,type,timer:0});
      tokens.push({x:edge-side*15,y:bottom+14,taken:false});
      if(rush) tokens.push({x:Math.sin(i)*26,y:bottom+31,taken:false});
    }
    while(ledges.length && ledges[0].top<camera-70) ledges.shift();
    while(tokens.length && tokens[0].y<camera-70) tokens.shift();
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
      facing*=-1;vx=facing*164;vy=198;airKick=false;
    } else return;
    burst(x,y-8,"#ffdc9a",7);options.sound("jump");
  }
  function finish() {
    if(over)return;
    over=true;options.sound("end");options.end({height:Math.floor(peak/8),coins:collected});
  }
  function tick(dt) {
    age+=dt;shake=Math.max(0,shake-dt*8);
    spawn();
    const oldX=x,oldY=y;
    if(wall){
      attached.timer+=dt;
      y-=dt*(attached.type==="ice"?44:17);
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
          x=edge;vx=0;vy=0;wall=p.side;attached=p;airKick=true;facing=-wall;
          burst(x,y-5,"#e7a376",5);shake=.4;break;
        }
        if(vy<0 && oldY-8>=p.top && y-8<=p.top && x*p.side>=p.edge*p.side){
          if(p.type==="spikes"){finish();return;}
          x=edge;wall=p.side;attached=p;y=p.top+6;vx=vy=0;airKick=true;facing=-wall;break;
        }
      }
    }
    for(const t of tokens) {
      if(!t.taken && Math.abs(x-t.x)<13 && Math.abs(y-t.y)<14) {
        t.taken=true;collected++;burst(t.x,t.y,"#ffef77",7);options.sound("coin");
      }
    }
    peak=Math.max(peak,y-14);camera=Math.max(camera,y-128);
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.t-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=100*dt;if(p.t<=0)particles.splice(i,1);}
    options.hud(Math.floor(peak/8),collected*(rush?2:1));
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
    const scale=Math.min(h/221,w/242)*ratio;
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height-13*scale);
    ctx.imageSmoothingEnabled=false;
    const sy=v=>Math.round(camera-v);
    const rect=(col,a,b,c,d)=>{ctx.fillStyle=col;ctx.fillRect(Math.round(a),Math.round(b),c,d);};
    for(const p of ledges){
      if(p.broken||p.bottom>camera+270)continue;
      const top=sy(p.top),height=p.top-p.bottom,width=38+(p.i%4)*5;
      const left=p.side===1?p.edge:p.edge-width;
      rect("#40293f",left-2,top-2,width+4,height+4);
      rect("#a75648",left,top,width,height-1);
      rect("#cc7658",left,top+3,width,4);
      rect("#f3a573",left,top,width,3);
      rect("#784048",left,top+height-6,width,6);
      for(let j=0;j<11;j++){
        const xx=left+((j*17+p.i*7)%(width-8)),yy=top+8+((j*11+p.i*9)%(height-14));
        rect(j%2?"#914948":"#c06b55",xx,yy,3+j%7,2);
      }
      if(p.type==="ice"){rect("#9cf1ef",left-1,top-2,width+2,4);rect("#6bc1dc",p.side===1?left:left+width-3,top,3,height);}
      if(p.type==="crumble"){for(let j=1;j<5;j++)rect("#4e303a",left+15+j%2*3,top+j*4,3,5);}
      if(p.type==="spikes"){for(let j=3;j<width-2;j+=8){rect("#f1dbce",left+j,top-4,5,4);rect("#fff3d6",left+j+2,top-7,2,4);}}
    }
    if(camera<25){rect("#6f3e42",-87,sy(5),48,9);rect("#ffc17e",-89,sy(7),52,4);}
    for(const t of tokens)if(!t.taken&&t.y<camera+250){
      if(coin.complete&&coin.naturalWidth)ctx.drawImage(coin,t.x-4,sy(t.y)-5+Math.sin(age*4+t.y)*.8,8,10);
    }
    for(const p of particles)rect(p.color,p.x,sy(p.y),2,2);
    ctx.save();ctx.translate(Math.round(x),sy(y));ctx.scale(facing,1);
    ctx.rotate(!ground&&!wall?(vy>0?-.12:.12):0);ctx.filter=options.filter;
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
