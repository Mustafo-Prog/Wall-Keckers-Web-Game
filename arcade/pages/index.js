import Head from "next/head";
import {useCallback,useEffect,useRef,useState} from "react";
import {BrandMark,Icon,PlayIcon} from "../components/Icons";
import PixelTitle from "../components/PixelTitle";
import {createEngine} from "../lib/engine";
import {skins,maps,artUrl,freeItems} from "../lib/catalog";
import Account from "../components/Account";
import Shop from "../components/Shop";

const initial={best:0,coins:0,runs:0,skin:"knight",map:"frost",login:null,owned:freeItems,payments:false,recent:[]};
async function api(action,data) {
 const response=await fetch("/api/game/"+action,data?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}:{cache:"no-store"});
 if(!response.ok){
  const data=await response.json().catch(()=>({}));
  const error=new Error(data.error||"Не удалось связаться с сервером.");
  error.status=response.status;
  throw error;
 }
 return response.json();
}
function Dialog({title,onClose,children}) {
 const box=useRef(null);
 useEffect(()=>{
  const previous=document.activeElement;
  box.current?.focus();
  const key=e=>{
   if(e.key==="Escape"){e.stopPropagation();onClose();}
   if(e.key==="Tab"){
    const items=box.current.querySelectorAll("button:not(:disabled), input:not(:disabled), [href], [tabindex='0']");
    if(!items.length)return;
    if(e.shiftKey&&(document.activeElement===items[0]||document.activeElement===box.current)){e.preventDefault();items[items.length-1].focus();}
    if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0].focus();}
   }
  };
  document.addEventListener("keydown",key,true);
  return()=>{document.removeEventListener("keydown",key,true);previous?.focus?.();};
 },[onClose]);
 return <div className="scrim" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><section className="dialog" ref={box} role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1}><div className="dhead"><h2 id="dialog-title">{title}</h2><button className="square" aria-label="Закрыть" onClick={onClose}><Icon name="close"/></button></div>{children}</section></div>;
}
export default function Arcade(){
 const [profile,setProfile]=useState(initial),[modal,setModal]=useState(""),[phase,setPhase]=useState("home");
 const [mode,setMode]=useState("classic"),[muted,setMuted]=useState(false),[message,setMessage]=useState(""),[large,setLarge]=useState(false);
 const [height,setHeight]=useState(0),[coins,setCoins]=useState(0),[result,setResult]=useState(null),[saved,setSaved]=useState(false);
 const canvas=useRef(null),machine=useRef(null),game=useRef(null),run=useRef(null),audio=useRef(null),quiet=useRef(false),loading=useRef(false);
 const afterLogin=useRef(null),activeMap=useRef("frost"),activeSkin=useRef("knight"),paymentQuery=useRef(null);
 const pending=useRef(null),ready=useRef(null),phaseRef=useRef("home"),modalRef=useRef(""),score=useRef({height:0,coins:0});
 const sound=useCallback(kind=>{
  if(quiet.current)return;
  try {
   const ctx=audio.current || (audio.current=new (window.AudioContext||window.webkitAudioContext)());
   if(ctx.state==="suspended")ctx.resume().catch(()=>{});
   const osc=ctx.createOscillator(), gain=ctx.createGain(),t=ctx.currentTime;
   const [start,end,length]=kind==="coin"?[780,1220,.095]:kind==="end"?[290,67,.25]:[240,510,.08];
   osc.type="square";osc.frequency.setValueAtTime(start,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
   gain.gain.setValueAtTime(.024,t);gain.gain.exponentialRampToValueAtTime(.001,t+length);
   osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+length);
  }catch{}
 },[]);
 function changePhase(value){phaseRef.current=value;setPhase(value);}
 function changeModal(value){modalRef.current=value;setModal(value);}
 const close=useCallback(()=>changeModal(""),[]);
 async function upload(record) {
  try{
   const p=await api("finish",record);setProfile(p);setSaved(true);
  }catch(error){
   // A removed profile cookie can leave a receipt that belongs to the old profile.
   if(error.status!==404)throw error;
   if(pending.current?.runId===record.runId){pending.current=null;try{localStorage.removeItem("wk-pending");}catch{}}
   setMessage("У этого забега другой профиль. Начни новый забег.");
   return;
  }
  if(pending.current?.runId===record.runId){pending.current=null;try{localStorage.removeItem("wk-pending");}catch{}}
  setMessage("");
 }
 useEffect(()=>{
  try {quiet.current=localStorage.getItem("wk-muted")==="true";setMuted(quiet.current);}catch{}
  // A single bootstrap request also covers React's development effect replay.
  if(!ready.current)ready.current=api("profile");
  let live=true;
  ready.current.then(async p=>{
   if(!live)return;setProfile({...initial,...p});
   if(!p.login)return;
   let raw;try{raw=localStorage.getItem("wk-pending");}catch{}
   if(raw){const record=JSON.parse(raw);pending.current=record;await upload(record);}
  }).catch(()=>{if(live)setMessage("Не удалось загрузить прогресс. Проверь соединение.");});
  return()=>{live=false;};
 },[]);
 const finish=useCallback(data=>{
  if(!run.current)return;
  const active=run.current;run.current=null;
  const record={...data,runId:active.id};pending.current=record;
  try{localStorage.setItem("wk-pending",JSON.stringify(record));}catch{}
  setResult({...data,coins:data.coins*(active.mode==="rush"?2:1),record:data.height>active.best});setSaved(false);
  changePhase("over");upload(record).catch(()=>setMessage("Результат ждёт отправки на сервер."));
 },[]);
 async function start(selected="classic"){
  if(loading.current||["playing","paused","loading"].includes(phaseRef.current))return;
  loading.current=true;changeModal("");changePhase("loading");setMessage("");sound("jump");
  try{
   let p;
   try{p=await (ready.current||api("profile"));}catch{ready.current=api("profile");p=await ready.current;}
   if(!p.login){afterLogin.current={mode:selected};changePhase("home");changeModal("account");return;}
   if(pending.current)await upload(pending.current);
   const {runId,map,skin}=await api("start",{mode:selected});
   activeMap.current=map;activeSkin.current=skin;
   run.current={id:runId,mode:selected,best:Math.max(p.best,profile.best)};
   score.current={height:0,coins:0};setMode(selected);setHeight(0);setCoins(0);setResult(null);changePhase("playing");
  }catch(e){changePhase("home");if(e.status===401){await refreshAccount();afterLogin.current={mode:selected};changeModal("account");}else setMessage(e.message);}
  finally{loading.current=false;}
 }
 useEffect(()=>{
  if(!(phase==="playing"||phase==="paused"))return;
  if(!game.current&&canvas.current){
   const selected=skins.find(s=>s.id===activeSkin.current)||skins[0];
   const track=maps.find(m=>m.id===activeMap.current)||maps[0];
   let oldH=-1,oldC=-1;
   game.current=createEngine(canvas.current,{mode,map:track.id,sprite:artUrl(selected),background:mode==="rush"?"/art/event.svg":artUrl(track),filter:selected.filter,sound,end:finish,hud:(h,c)=>{score.current.height=h;score.current.coins=mode==="rush"?c/2:c;if(h!==oldH){setHeight(h);oldH=h;}if(c!==oldC){setCoins(c);oldC=c;}}});
  }
  game.current?.pause(phase==="paused");
 },[phase,mode,profile.skin,finish,sound]);
 useEffect(()=>{if(phase==="home"||phase==="over"){game.current?.stop();game.current=null;}},[phase]);
 useEffect(()=>()=>game.current?.stop(),[]);
 useEffect(()=>{
  const leave=e=>{
   if(!run.current||e.persisted)return;
   const record={runId:run.current.id,...score.current};
   try{localStorage.setItem("wk-pending",JSON.stringify(record));}catch{}
   navigator.sendBeacon?.("/api/game/finish",new Blob([JSON.stringify(record)],{type:"application/json"}));
  };
  window.addEventListener("pagehide",leave);
  return()=>window.removeEventListener("pagehide",leave);
 },[]);
 function pause(){if(phaseRef.current==="playing"){game.current?.pause(true);changePhase("paused");}}
 function show(which){pause();changeModal(which);}
 const actions=useRef(null);actions.current={start,pause};
 useEffect(()=>{
  const down=e=>{
   if(modalRef.current || e.repeat)return;
   if(e.code==="Escape"){
    if(phaseRef.current==="playing")actions.current.pause();
    else if(phaseRef.current==="paused")changePhase("playing");
    else setLarge(false);return;
   }
   if(e.code!=="Space")return;
   if(phaseRef.current==="playing"){if(e.target.closest?.("button")&&e.target.matches(":focus-visible"))return;e.preventDefault();game.current?.jump();}
   else if(phaseRef.current==="home"&&!e.target.closest?.("button")){e.preventDefault();actions.current.start();}
  };
  const up=e=>{if(e.code==="Space")game.current?.release();};
  const visibility=()=>{if(document.hidden)actions.current.pause();};
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",pause);document.addEventListener("visibilitychange",visibility);
  return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",pause);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 async function refreshAccount(){
  ready.current=api("profile");
  const p=await ready.current;setProfile({...initial,...p});setMessage("");
  return p;
 }
 async function accountChanged(){
  const p=await refreshAccount();const next=afterLogin.current;afterLogin.current=null;close();
  if(!p.login){changePhase("home");setResult(null);return;}
  if(next?.shop){changeModal(next.shop);return;}
  if(next?.mode)await start(next.mode);
 }
 async function shopAction(action,item){
  const data=await api(action,{item});
  if(action==="checkout"){window.location.assign(data.url);return;}
  setProfile(data);ready.current=Promise.resolve(data);
 }
 useEffect(()=>{
  const query=paymentQuery.current??new URLSearchParams(location.search);
  if(!query.has("purchase"))return;
  paymentQuery.current=query;
  const item=query.get("item");let stopped=false,timer;
  history.replaceState(null,"",location.pathname);
  if(query.get("purchase")==="cancel"){api("cancel-checkout",{order:query.get("order")}).then(()=>setMessage("Оплата отменена.")).catch(e=>setMessage(e.message));return;}
  changeModal("collection");setMessage("Ожидаем подтверждение платежа.");
  let attempts=0;
  async function poll(){
    if(stopped)return;
    try{
      const p=await api("profile");if(stopped)return;setProfile({...initial,...p});
      if(p.owned?.includes(item)){setMessage("Покупка в коллекции.");return;}
    }catch{}
    if(++attempts<12)timer=setTimeout(poll,1500);
    else setMessage("Проверь коллекцию позже: подтверждение ещё не получено.");
  }
  poll();return()=>{stopped=true;clearTimeout(timer);};
 },[]);
 const player=skins.find(s=>s.id===profile.skin)||skins[0];
 const isRun=phase==="playing"||phase==="paused", home=phase==="home"||phase==="loading";
 const track=maps.find(m=>m.id===profile.map)||maps[0];
 const currentTrack=isRun?(maps.find(m=>m.id===activeMap.current)||track):track;
 const title=mode==="rush"&&!home?"Ночной каньон":currentTrack.name;
 function toggleSound(){quiet.current=!quiet.current;setMuted(quiet.current);try{localStorage.setItem("wk-muted",String(quiet.current));}catch{}if(!quiet.current)sound("coin");}
 return <><Head><title>Wall Kickers — Ледяной перевал</title><meta name="description" content="Прыгай от стены к стене, собирай монеты и покоряй закатный каньон."/><meta name="theme-color" content="#12141b"/><link rel="icon" href="/art/monkey.svg"/></Head>
 <header className="header"><div className="headinner"><button className="brand" aria-label="Wall Kickers — игровой зал" onClick={()=>{close();if(phase==="over")changePhase("home");}}><BrandMark/><span>WALL<span className="brandLight">KICKERS</span></span></button>
 <nav aria-label="Меню игры">{[["arcade","Игра",""],["grid","Коллекция","collection"],["trophy","Рекорды","records"]].map(([icon,label,id])=><button key={label} className={modal===id||(!id&&!["collection","records"].includes(modal))?"navactive":""} onClick={()=>id?show(id):close()}><Icon name={icon}/>{label}</button>)}</nav>
 <div className="account"><button className="wallet" aria-label={"Монеты: "+profile.coins} onClick={()=>show("records")}><img src="/art/coin.svg" alt=""/>{profile.coins}</button><button className="loginButton" onClick={()=>{afterLogin.current=null;show("account");}}>{profile.login||"Войти"}</button></div></div></header>
 <main className="gameLayout"><section ref={machine} className={"machine"+(large?" cinema":"")} aria-label="Игровой автомат Wall Kickers">
 <div className={"screen"+(mode==="rush"&&isRun?" rush":"")}>
 <div className="scenery" style={{backgroundImage:"url("+(mode==="rush"&&!home?"/art/event.svg":artUrl(currentTrack))+")"}}/>
 <div className={"screenbar"+(isRun?" inRun":"")}><span className="modeChip"><i/>{mode==="rush"&&!home?"МОНЕТНЫЙ ДОЖДЬ":"АРКАДНЫЙ РЕЖИМ"}</span><div className="tools">
 {isRun&&<button className="tool" aria-label={phase==="playing"?"Пауза":"Снять паузу"} onClick={()=>phase==="playing"?pause():changePhase("playing")}><Icon name="pause"/></button>}
 <button className="tool" onClick={toggleSound} aria-label={muted?"Включить звук":"Выключить звук"} title={muted?"Включить звук":"Выключить звук"}><Icon name={muted?"muted":"volume"}/></button>
 <button className="tool" aria-label={large?"Свернуть экран":"Развернуть экран"} title="Размер игрового экрана" onClick={()=>setLarge(!large)}><Icon name="expand"/></button></div></div>
 {home&&<><div className="sceneExtras" aria-hidden="true"><i className="previewWall pw1"/><i className="previewWall pw2"/><i className="previewWall pw3"/><i className="previewFlag"/><img className="sceneMonkey" src={artUrl(player)} alt="" style={{filter:player.filter}}/>{[0,1,2].map((n)=><img key={n} className={"sceneCoin c"+n} src="/art/coin.svg" alt=""/>)}</div>
 <div className="titlegroup"><PixelTitle/><button className="play" disabled={phase==="loading"} onClick={()=>start()}><PlayIcon/>{phase==="loading"?"Загрузка…":"Начать игру"}</button><div className="keyhint">или нажми <kbd>ПРОБЕЛ</kbd></div></div></>}
 {isRun&&<><canvas ref={canvas} aria-label="Прыжок — нажмите на каньон или пробел" tabIndex={0} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);game.current?.jump();}} onPointerUp={()=>game.current?.release()} onPointerCancel={()=>game.current?.release()}/><div className="scoreboard"><strong aria-label={"Высота "+height}>{height}</strong><div><span><img src="/art/coin.svg" alt="Монеты"/>{profile.coins+coins}</span><span><Icon name="trophy" size={16}/>{profile.best}</span></div></div></>}
 {isRun&&height===0&&phase==="playing"&&<div className="startHint">Коснись экрана или зажми пробел для прыжка</div>}
 {phase==="paused"&&<div className="gameOverlay"><div className="gameMessage"><Icon name="pause" size={26}/><h2>Пауза</h2><button className="play" onClick={()=>changePhase("playing")}><PlayIcon/>Продолжить</button><button className="textbutton" onClick={()=>game.current?.finish()}>Завершить забег</button></div></div>}
 {phase==="over"&&result&&<div className="gameOverlay"><div className="gameMessage"><Icon name="trophy" size={28}/><div className="micro">{result.record?"НОВЫЙ РЕКОРД":"ЗАБЕГ ЗАВЕРШЁН"}</div><h2>{result.height} м</h2><div className="earned"><img src="/art/coin.svg" alt="Монеты"/> +{result.coins} <small>· {saved?"Сохранено":"Сохранение…"}</small></div><button className="play" onClick={()=>start(mode)}><PlayIcon/>Ещё раз</button><button className="textbutton" onClick={()=>changePhase("home")}>В игровой зал</button></div></div>}
 </div><div className="machineFoot"><div className="world"><span className="worldNumber">КАРТА</span><b>{title}</b></div><button onClick={()=>show("help")}><Icon name="keyboard" size={17}/>Управление</button></div></section>
 {message&&<div className="notice" role="status">{message} {pending.current&&<button onClick={()=>upload(pending.current).catch(()=>setMessage("Связь пока недоступна."))}>Повторить</button>}</div>}
 <div className="dashboard"><div className="lobbyIntro"><h1>Игровой зал</h1><p>{profile.login?"Игрок · "+profile.login:"Wall Kickers"}</p></div><section className="card statsCard"><div className="cardhead"><div className="eyebrow"><span className="tinyBox"><Icon name="flag" size={14}/></span> ПРОФИЛЬ ИГРОКА</div><span className="dots" aria-hidden="true">•••</span></div><h2>Твой прогресс</h2>
 <div className="stats">{[["trophy",profile.best,"м","Рекорд"],["coin",profile.coins,"","Монеты"],["arcade",profile.runs,"","Забеги"]].map(([icon,num,unit,label])=><div className={"stat "+icon} key={icon}><span className="statValue"><Icon name={icon} size={20}/><strong>{num}</strong>{unit&&<em>{unit}</em>}</span><span>{label}</span></div>)}</div></section>
 <section className="card loadout"><h2>Твой набор</h2><button onClick={()=>show("maps")}><img src={artUrl(track)} alt=""/><span><small>Карта</small><b>{track.name}</b></span><em>Сменить</em></button><button onClick={()=>show("collection")}><img src={artUrl(player)} alt="" style={{filter:player.filter}}/><span><small>Персонаж</small><b>{player.name}</b></span><em>Сменить</em></button></section>
 <section className="card eventCard"><div className="eventArt"/><div className="eventText"><div className="eyebrow"><span className="tinyBox"><Icon name="bolt" size={14}/></span> СОБЫТИЕ</div><h2>Монетный дождь</h2><p>Ночной каньон и вдвое больше монет.</p><button className="eventButton" onClick={()=>show("event")}><PlayIcon/>Играть в событие</button></div></section></div>
 <footer><div><span className="footerPixel">✦</span> WALL KICKERS <i/> WEB ARCADE</div><button onClick={()=>show("help")}><Icon name="help" size={15}/> Как играть</button></footer></main>
 {modal&&<Dialog title={({collection:"Коллекция",maps:"Коллекция",account:profile.login?"Аккаунт":"Вход в аккаунт",records:"Твои рекорды",help:"Управление",event:"Монетный дождь"})[modal]} onClose={close}>
 {modal==="account"&&<Account api={api} login={profile.login} onChange={accountChanged} canLogout={!isRun&&!pending.current}/>}
 {["collection","maps"].includes(modal)&&<Shop initialTab={modal==="maps"?"maps":"skins"} profile={profile} disabled={isRun} onAction={shopAction} onLogin={()=>{afterLogin.current={shop:modal};changeModal("account");}}/>}
 {modal==="records"&&<><p>Твои десять лучших забегов по высоте.</p>{profile.recent.length?<ol className="records">{profile.recent.map((r,i)=><li key={r.id}><b>{String(i+1).padStart(2,"0")}</b><div>{r.mode==="rush"?"Монетный дождь":maps.find(m=>m.id===r.map)?.name||"Закатный каньон"}<small>{new Date(r.finished).toLocaleDateString("ru-RU")}</small></div><span>{r.height} м</span><small>+{r.coins} 🪙</small></li>)}</ol>:<div className="empty"><Icon name="trophy" size={34}/><h3>Первый рекорд впереди</h3><p>Заверши забег, и его результат появится здесь.</p></div>}</>}
 {modal==="help"&&<div className="instructions"><div><kbd>ПРОБЕЛ</kbd><p><b>Оттолкнись от стены</b>Нажми пробел, кликни или коснись каньона. Удерживай, чтобы прыгнуть выше.</p></div><div><Icon name="bolt"/><p><b>Развернись в воздухе</b>Отпусти и нажми ещё раз для обратного прыжка. Касание стены восстановит его.</p></div><div><Icon name="mountain"/><p><b>Выбирай зацепку</b>Лёд скользит, рыхлый камень крошится. Обходи шипы и собирай монеты.</p></div><div><kbd>ESC</kbd><p><b>Пауза</b>Останови забег или продолжи с того же места.</p></div></div>}
 {modal==="event"&&<><div className="eventPreview"/><p>Прыгай между скалами ночного каньона и собирай золотой дождь. Каждая монета в этом режиме приносит две монеты в твой профиль.</p><button className="play" disabled={isRun} onClick={()=>start("rush")}><PlayIcon/>{isRun?"Сначала заверши забег":"Начать событие"}</button></>}
 </Dialog>}</>;
}
