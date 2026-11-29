import {useState} from "react";
export default function Account({api,login,onChange,canLogout}){
  const [register,setRegister]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    const data=new FormData(event.currentTarget);
    try{
      if(login){await api("logout",{});await onChange();}
      else{
        await api(register?"register":"login",{login:data.get("login"),password:data.get("password")});
        await onChange();
      }
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <form className="authForm" onSubmit={submit}>
    {login?<p>Ты вошёл как <b>{login}</b>. На другом устройстве используй тот же логин и пароль.</p>:<>
      <div className="switcher">{["Вход","Регистрация"].map((title,i)=><button type="button" key={title} disabled={busy} aria-pressed={register===Boolean(i)} onClick={()=>{setRegister(Boolean(i));setError("");}}>{title}</button>)}</div>
      <label>Логин<input name="login" autoComplete="username" autoCapitalize="none" spellCheck="false" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" required/></label>
      {register&&<small>3–24 латинских буквы, цифры или знак _.</small>}
      <label>Пароль<input name="password" type="password" autoComplete={register?"new-password":"current-password"} minLength={8} maxLength={128} required/></label>
      {register&&<small>От 8 до 128 символов.</small>}
    </>}
    {error&&<p role="alert" className="formError">{error}</p>}
    <button className="play" disabled={busy||(login&&!canLogout)}>{busy?"Подожди…":login?"Выйти из аккаунта":register?"Создать аккаунт":"Войти"}</button>
    {login&&!canLogout&&<small>Заверши забег, чтобы выйти.</small>}
  </form>;
}
