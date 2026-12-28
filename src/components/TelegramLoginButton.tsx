"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { RobotIcon, GlobeIcon, ArrowClockwiseIcon, CheckCircleIcon, QrCodeIcon, TelegramLogoIcon, XIcon } from "@phosphor-icons/react";
import { ModalPresence } from "./ModalPresence";
import { safeReturnUrl } from "@/lib/return-url";
import type { Lang } from "@/lib/lang";

const QR = dynamic(()=>import("qrcode.react").then(mod=>mod.QRCodeSVG),{ssr:false});

type Challenge = { id: string; code: string; expires_at: string };
type Login = {challenge: Challenge; link:string; native:string};

export function TelegramLoginButton({compact=false,lang="ru",returnUrl}: {compact?:boolean;lang?:Lang;returnUrl?:string}) {
  const en=lang==="en";
  const router=useRouter();
  const [login,setLogin]=useState<Login>();
  const [qr,setQR]=useState(false);
  const [watch,setWatch]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [error,setError]=useState<"expired"|"network"|null>(null);
  const target=safeReturnUrl(returnUrl??(typeof window==="undefined"?"/":location.pathname+location.search));
  const destination=encodeURIComponent(target);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    let timer:number|undefined;
    setError(null);
    setLogin(undefined);
    setWatch(false);
    setQR(false);
    async function start(){
      try{
        const [profile,res]=await Promise.all([
          fetch("/api/tg-bot?login=1",{signal}),
          fetch("/api/auth/telegram/bot?return_url="+destination,{method:"POST",cache:"no-store",signal}),
        ]);
        if(!profile.ok||!res.ok)throw new Error();
        const {username}=await profile.json();
        const {challenge,already_auth}=await res.json() as {challenge:Challenge;already_auth?:boolean};
        if(already_auth){location.replace(target);return}
        if(!challenge?.code||!username||!/^[a-z0-9_]+$/i.test(username))throw new Error();
        if(signal.aborted)return;
        setLogin({challenge,link:"https://t.me/"+username+"?start=login_"+challenge.code,native:"https://t.me/"+username+"?startapp=web_"+challenge.code});
        timer=window.setTimeout(()=>{setError("expired");setQR(false);setWatch(false)},Math.max(0,Date.parse(challenge.expires_at)-Date.now()));
      }catch{if(!signal.aborted)setError("network")}
    }
    void start();
    return()=>{controller.abort();window.clearTimeout(timer)};
  },[destination,attempt,target]);

  useEffect(()=>{
    if(!login||!watch||error)return;
    const controller=new AbortController();
    let timeout:number|undefined;
    let busy=false;
    const poll=async()=>{
      if(controller.signal.aborted||busy||document.hidden)return;
      busy=true;
      window.clearTimeout(timeout);
      let delay=1900;
      try{
        const response=await fetch("/api/auth/telegram/bot?id="+encodeURIComponent(login.challenge.id),
          {signal:controller.signal,cache:"no-store"});
        if(!response.ok)throw new Error();
        const data=await response.json();
        if(controller.signal.aborted)return;
        if(data.status==="approved"){
          const next=safeReturnUrl(data.return_url,target);
          if(next!==location.pathname+location.search)router.replace(next);
          router.refresh();
          return;
        }
        if(data.status==="expired"||data.status==="consumed"){setError("expired");setQR(false);return}
      }catch{delay=4500}finally{busy=false}
      if(!controller.signal.aborted)timeout=window.setTimeout(poll,delay);
    };
    void poll();
    document.addEventListener("visibilitychange",poll);
    window.addEventListener("focus",poll);
    return()=>{controller.abort();window.clearTimeout(timeout);document.removeEventListener("visibilitychange",poll);window.removeEventListener("focus",poll)};
  },[login,watch,error,router,target]);

  const browser="/api/auth/telegram?return_url="+destination;
  if(error)return <div className="sign-in">
    <button className="v-action primary" onClick={()=>setAttempt(a=>a+1)}><ArrowClockwiseIcon size={21}/>{en?"Try again":"Попробовать снова"}</button>
    <a className="v-text-link" href={browser}>{en?"Telegram in browser":"Telegram в браузере"}</a>
    <p role="alert" className="v-feedback">{error==="expired"?(en?"Sign-in link expired.":"Время входа истекло."):(en?"Could not connect to Telegram.":"Не удалось подключиться к Telegram.")}</p>
  </div>;

  const button=<><TelegramLogoIcon size={24} weight="fill"/>{en?"Sign in with Telegram":"Войти через Telegram"}</>;
  return <div className={"sign-in"+(compact?" compact":"")}>
    <div className="signin-row">
      {login?<a className="v-action primary" href={login.native} onClick={()=>setWatch(true)} target="_blank" rel="noreferrer">{button}</a>
        :<button className="v-action primary" disabled aria-busy>{button}</button>}
      {!compact&&<button className="v-icon v-glass qr-trigger" type="button" title={en?"Sign in by QR code":"Войти по QR-коду"}
        aria-label={en?"Sign in by QR code":"Войти по QR-коду"} onClick={()=>{setQR(true);setWatch(true)}} disabled={!login}>
        <QrCodeIcon size={26} weight="bold"/>
      </button>}
    </div>
    <div className="entry-alternatives">
      <a href={browser}><GlobeIcon size={18}/>{en?"Browser":"В браузере"}</a>
      {login?<a href={login.link} onClick={()=>setWatch(true)} target="_blank" rel="noreferrer"><RobotIcon size={18}/>{en?"Use bot":"Через бота"}</a>
        :<button disabled><RobotIcon size={18}/>{en?"Use bot":"Через бота"}</button>}
    </div>
    {watch && <p role="status" className="v-feedback"><CheckCircleIcon size={18}/>{en?"Confirm in Telegram":"Подтверди в Telegram"} <strong>{login?.challenge.code.slice(-6).toUpperCase()}</strong></p>}
    <ModalPresence open={qr} onClose={()=>setQR(false)} label={en?"Sign in by QR code":"Вход по QR-коду"}>
      <div className="qr-card">
        <button className="modal-close" aria-label={en?"Close":"Закрыть"} onClick={()=>setQR(false)}><XIcon size={20}/></button>
        <h2>{en?"Scan to sign in":"Вход по QR-коду"}</h2>
        <p>{en?"Point your phone camera at the code and confirm in the Mini App.":"Наведи камеру телефона на код и подтверди вход в Mini App."}</p>
        <div className="qr-frame">{login && <QR value={login.native} size={214} marginSize={4} level="M" />}</div>
        <strong>{login?.challenge.code.slice(-6).toUpperCase()}</strong>
        <p>{en?"This code signs you in. Keep it private.":"Код открывает доступ к аккаунту. Не пересылай его."}</p>
      </div>
    </ModalPresence>
  </div>;
}
