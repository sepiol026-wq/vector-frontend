"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowDownIcon,CheckIcon,CircleNotchIcon,CopyIcon,TelegramLogoIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {ModalPresence} from "./ModalPresence";
import {AuthRequiredModal} from "./AuthRequiredModal";
import {haptic} from "@/lib/tactile";
import {json} from "@/lib/catalog";
import {installMessage, requestInstall} from "@/lib/install-request";
import type {Lang} from "@/lib/lang";

type Props={owner:string;moduleName:string;platform:string;dlCommand:string;lang:Lang;loggedIn:boolean};
export function InstallButton({owner,moduleName,platform,dlCommand,lang,loggedIn}:Props){
  const en=lang==="en";
  const [state,setState]=useState<"idle"|"review"|"pending"|"done"|"help"|"login">("idle");
  const [bot,setBot]=useState("");
  const life=useRef<AbortController|null>(null);
  useEffect(()=>()=>{life.current?.abort()},[]);
  async function install(){
    if(!loggedIn){setState("login");return}
    life.current?.abort();
    const c=life.current=new AbortController();
    const signal=c.signal;
    setState("pending");
    const result = await requestInstall(
      { developer: owner, name: moduleName, platform },
      signal,
      () => setState("review"),
    );
    if (signal.aborted) return;
    if (result.status === "login") { setState("login"); return; }
    if (result.status === "ok") {
      haptic("success");
      setState("done");
      toast.success(en ? "Module installed" : "Модуль установлен");
      setTimeout(() => { if (!signal.aborted) setState("idle"); }, 3500);
      return;
    }
    if (result.status !== "unreachable") {
      setState("idle");
      const message = installMessage(result, en);
      if (result.status === "cancelled" || result.status === "pending") toast(message);
      else toast.error(message);
      return;
    }
    setState("help");
    void json<{username:string}>("/api/tg-bot",{signal}).then(d=>setBot(d.username)).catch(()=>{});
  }
  const done=state==="done",pending=state==="pending"||state==="review",label=en?"Install":"Установить";
  return <>
    <button type="button" className="v-action primary install-now" disabled={pending||done} onClick={install}>
      {pending?<CircleNotchIcon size={20} className="spin"/>:done?<CheckIcon size={20}/>:<ArrowDownIcon size={20} weight="bold"/>}
      {state==="review"?(en?"Check Hotaru":"Проверь Hotaru"):pending?(en?"Installing…":"Установка…"):done?(en?"Installed":"Готово"):label}
    </button>
    <ModalPresence open={state==="help"} label={label} onClose={()=>setState("idle")}>
      <section className="v-sheet install-help">
        <header><h2>{en?"Install manually":"Установить вручную"}</h2><button className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setState("idle")}><XIcon size={19}/></button></header>
        <p>{en?"No confirmation from your userbot. Start the Vector bot, or paste this command into Telegram with your command prefix.":"Юзербот не подтвердил установку. Запусти бота Vector или отправь команду в Telegram со своим префиксом."}</p>
        <code>{dlCommand}</code>
        <button className="v-action primary" onClick={async()=>{try{await navigator.clipboard.writeText(dlCommand);toast.success(en?"Copied":"Скопировано")}catch{toast.error(en?"Copy failed":"Не удалось скопировать")}}}><CopyIcon size={19}/>{en?"Copy command":"Скопировать команду"}</button>
        {bot&&<a href={"https://t.me/"+bot} target="_blank" rel="noreferrer" className="v-action ghost"><TelegramLogoIcon size={19}/>{en?"Open bot":"Открыть бота"}</a>}
      </section>
    </ModalPresence>
    {state==="login"&&<AuthRequiredModal title={label} description={en?"Sign in with Telegram to install.":"Войди через Telegram для установки."} lang={lang} onClose={()=>setState("idle")}/>}
  </>;
}
