"use client";
import {useEffect,useState} from "react";
import {DesktopIcon,CheckCircleIcon} from "@phosphor-icons/react";
import {ModalPresence} from "./ModalPresence";
import {bootstrapMiniAppSession,miniAppInitData} from "./MiniAppAuth";
import {haptic} from "@/lib/tactile";

/** Approve only a fresh start_param signed by Telegram and only after an explicit tap. */
export function NativeLogin(){
  const [code,setCode]=useState("");
  const [state,setState]=useState<"ask"|"busy"|"done"|"fail">("ask");
  const [en,setEn]=useState(false);
  const [device,setDevice]=useState<string|null>(null);
  useEffect(()=>{
    const sync=()=>{
      const signed=new URLSearchParams(miniAppInitData()).get("start_param");
      const next=signed?.match(/^web_([a-f0-9]{32})$/)?.[1];
      if(!next)return;
      try{if(sessionStorage.getItem("vector-web-seen")===next)return}catch{}
      setEn(document.documentElement.lang==="en");
      setCode(next);
    };
    sync();
    window.addEventListener("vector-native",sync);
    return ()=>window.removeEventListener("vector-native",sync);
  },[]);
  useEffect(()=>{
    if(!code)return;
    const controller=new AbortController();
    setDevice(null);
    const preview=async()=>{
      try{
        if(!await bootstrapMiniAppSession()||controller.signal.aborted)throw new Error();
        const response=await fetch("/api/auth/telegram/approve",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"preview",code}),
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),
        });
        if(!response.ok)throw new Error();
        const value=await response.json();
        if(!controller.signal.aborted)setDevice(value.device||"");
      }catch{if(!controller.signal.aborted)setState("fail")}
    };
    void preview();
    return ()=>controller.abort();
  },[code]);
  const close=()=>{try{sessionStorage.setItem("vector-web-seen",code)}catch{}setCode("");setState("ask")};
  const approve=async()=>{
    setState("busy");
    try{
      if(!await bootstrapMiniAppSession())throw new Error();
      const res=await fetch("/api/auth/telegram/native",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({initData:miniAppInitData()}),signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw new Error();
      setState("done");haptic("success");
    }catch{setState("fail");haptic("error")}
  };
  const title=state==="done"?(en?"Signed in":"Вход выполнен"):state==="fail"?(en?"Request expired":"Запрос устарел"):(en?"Sign in to Vector?":"Войти на сайте Vector?");
  return <ModalPresence open={!!code} label={title} busy={state==="busy"} onClose={close}>
    <section className="native-sign">
      {state==="done"?<CheckCircleIcon size={40} weight="duotone"/>:<DesktopIcon size={40} weight="duotone"/>}
      <h2>{title}</h2>
      {state==="ask"||state==="busy"?<>
        <p>{en?"Only approve if you are signing in at www.0xvector.lol and see this same code.":"Подтверди, только если сам входишь на www.0xvector.lol и видишь тот же код."}</p>
        <div className="pair-preview"><b>{device===null?(en?"Checking device…":"Проверяем устройство…"):device||(en?"New device":"Новое устройство")}</b>
          <strong>{code.slice(-6).toUpperCase()}</strong>
        </div>
        <button className="v-action primary" disabled={state==="busy"||device===null} onClick={approve}>{en?"Confirm sign-in":"Подтвердить вход"}</button>
        <button className="v-action ghost" disabled={state==="busy"} onClick={close}>{en?"Cancel":"Отменить"}</button>
      </>:<>
        <p>{state==="fail"?(en?"Request another code on the website.":"Запроси новый код на сайте."):(en?"Return to your browser. Your catalog is ready.":"Вернись в браузер. Твой каталог уже открыт.")}</p>
        <button onClick={close} className="v-action primary">{en?"Done":"Готово"}</button>
      </>}
    </section>
  </ModalPresence>;
}
