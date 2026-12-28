"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowDownIcon,CheckIcon,CircleNotchIcon,CopyIcon,TelegramLogoIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {ModalPresence} from "./ModalPresence";
import {AuthRequiredModal} from "./AuthRequiredModal";
import {haptic} from "@/lib/tactile";
import {json} from "@/lib/catalog";
import type {Lang} from "@/lib/lang";

type Props={owner:string;moduleName:string;platform:string;dlCommand:string;lang:Lang;loggedIn:boolean};
export function InstallButton({owner,moduleName,platform,dlCommand,lang,loggedIn}:Props){
  const en=lang==="en";
  const [state,setState]=useState<"idle"|"pending"|"done"|"help"|"login">("idle");
  const [bot,setBot]=useState("");
  const life=useRef<AbortController|null>(null);
  useEffect(()=>()=>{life.current?.abort()},[]);
  async function install(){
    if(!loggedIn){setState("login");return}
    life.current?.abort();
    const c=life.current=new AbortController();
    const signal=c.signal;
    setState("pending");
    try{
      const data=await json<{request_id:string}>("/api/tg-bot/install",{method:"POST",headers:{"Content-Type":"application/json"},signal,
        body:JSON.stringify({owner,module_name:moduleName,platform})});
      for(let i=0;i<18;i++){
        await new Promise(resolve=>setTimeout(resolve,i<3?850:1550));
        if(signal.aborted)return;
        const {status}=await json<{status:string}>("/api/tg-bot/install?id="+data.request_id,{signal});
        if(status==="pending")continue;
        if(status!=="ok")break;
        haptic("success");setState("done");
        toast.success(en?"Module installed":"Модуль установлен");
        setTimeout(()=>{if(!signal.aborted)setState("idle")},3500);return;
      }
    }catch(error){
      if(signal.aborted)return;
      if(error instanceof Error&&error.message==="401"){setState("login");return}
      if(error instanceof Error&&error.message==="429"){toast.error(en?"Wait a few seconds":"Подожди несколько секунд");setState("idle");return}
    }
    setState("help");
    void json<{username:string}>("/api/tg-bot",{signal}).then(d=>setBot(d.username)).catch(()=>{});
  }
  const done=state==="done",pending=state==="pending",label=en?"Install":"Установить";
  return <>
    <button type="button" className="v-action primary install-now" disabled={pending||done} onClick={install}>
      {pending?<CircleNotchIcon size={20} className="spin"/>:done?<CheckIcon size={20}/>:<ArrowDownIcon size={20} weight="bold"/>}
      {pending?(en?"Installing…":"Установка…"):done?(en?"Installed":"Готово"):label}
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
