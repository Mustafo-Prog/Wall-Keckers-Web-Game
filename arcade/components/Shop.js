import {useState} from "react";
import {skins,maps,artUrl} from "../lib/catalog";
export default function Shop({profile,onAction,onLogin,initialTab="skins",disabled}){
  const [tab,setTab]=useState(initialTab),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const list=tab==="maps"?maps:skins;
  async function act(action,item){
    if(!profile.login)return onLogin();
    if(busy)return;
    setBusy(true);setError("");
    try{await onAction(action,item);}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <><div className="switcher">{[["skins","Персонажи"],["maps","Карты"]].map(([key,title])=><button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setError("");}}>{title}</button>)}</div>
    <p className="shopBalance"><img src="/art/coin.svg" alt="Монеты"/> {profile.coins} · Баланс</p>
    {error&&<p role="alert" className="formError">{error}</p>}
    {disabled&&<p>Сменить экипировку можно после забега.</p>}
    <div className="shopGrid">{list.map(item=>{
      const owned=item.price===0||profile.owned?.includes(item.id);
      const selected=item.id===profile.skin||item.id===profile.map;
      return <article className={"shopItem"+(selected?" selected":"")} key={item.id}>
        <div className={"itemArt "+tab}><img alt="" src={artUrl(item)} style={{filter:item.filter}}/></div><h3>{item.name}</h3>
        {owned?<button disabled={selected||busy||disabled} onClick={()=>act("equip",item.id)}>{selected?"✓ Выбрано":"Выбрать"}</button>:<>
          <button disabled={busy||disabled} onClick={()=>act("buy",item.id)}><img alt="Монеты" src="/art/coin.svg"/>{item.price} монет</button>
          <button className="donate" disabled={!profile.payments||busy||disabled} onClick={()=>act("checkout",item.id)}>Донат · {(item.cents/100).toFixed(2)} $</button>
        </>}
      </article>;
    })}</div>
    {!profile.payments&&<p className="shopNote">Покупки за монеты доступны после входа. Денежная оплата пока отключена.</p>}
  </>;
}
