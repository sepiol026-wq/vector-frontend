"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRightIcon, GithubLogoIcon, QuestionIcon, XIcon } from "@phosphor-icons/react";
import { safeReturnUrl } from "@/lib/return-url";
import { Landscape, ScenePicker } from "@/components/Scenes";
import { Language, Wordmark } from "@/components/NavBar";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";
import { bootstrapMiniAppSession, isMiniApp } from "@/components/MiniAppAuth";
import { ModalPresence } from "@/components/ModalPresence";
import type { Lang } from "@/lib/lang";
import "./welcome.css";

export function LoginPageContent({initialLang="ru",knownGuest=false,standalone=false}: {initialLang?:Lang;knownGuest?:boolean;standalone?:boolean}) {
  const router=useRouter();
  const params=useSearchParams();
  const destination=safeReturnUrl(params.get("return_url"));
  const [lang,setLang]=useState(initialLang);
  const [help,setHelp]=useState(false);
  const [status,setStatus]=useState<"start"|"mini"|"login"|"failed">("start");
  const en=lang==="en";
  useEffect(()=>{
    const sync=(event:Event)=>setLang((event as CustomEvent<Lang>).detail);
    window.addEventListener("vector-lang-change",sync);
    return ()=>window.removeEventListener("vector-lang-change",sync);
  },[]);
  useEffect(()=>{
    let active=true;
    async function check(){
      const mini=isMiniApp();
      if(mini)setStatus("mini");
      try{
        const ok=mini?await bootstrapMiniAppSession():false;
        if(!active)return;
        if(ok){
          if(standalone)router.replace(destination);
          router.refresh();
        }else setStatus("login");
      }catch{if(active)setStatus("failed")}
    }
    void check();
    return()=>{active=false};
  },[router,destination,standalone]);

  const helpLabel=en?"How to sign in":"Как войти";
  return <main className="welcome">
    <Landscape welcome/>
    <header className="entry-top">
      <Wordmark/>
      <div className="v-tools">
        <button type="button" onClick={()=>setHelp(true)} className="entry-help" aria-label={helpLabel}>
          <QuestionIcon size={21}/><span>{helpLabel}</span>
        </button>
        <Language lang={lang}/>
      </div>
    </header>
    <section className="entry-main">
      <h1>{en?"Modules for":"Модули для"}<br/><span>{en?"your userbot":"юзерботов"}</span></h1>
      <p className="entry-intro">{en?"Search by task, explore the code and install modules for Heroku and Hotaru.":"Ищи по задаче, смотри код и устанавливай модули для Heroku и Hotaru."}</p>
      <div className="entry-auth">
        {status==="start"||status==="mini"?<div className="v-action primary entering" role="status">
          {status==="mini"?(en?"Opening Vector…":"Открываем Vector…"):(en?"Sign in with Telegram":"Войти через Telegram")}</div>
          :<TelegramLoginButton returnUrl={knownGuest?(location.pathname+location.search):destination} lang={lang}/>}
        {status==="failed"&&<p role="alert" className="v-feedback">{en?"Open the app again in Telegram or sign in via the bot.":"Открой Mini App заново или войди через бота."}</p>}
      </div>
    </section>
    <footer className="entry-footer">
      <a href="https://github.com/sepiol026-wq/vector-frontend" target="_blank" rel="noreferrer" className="entry-github">
        <GithubLogoIcon size={21} weight="fill"/> GitHub <ArrowUpRightIcon size={15}/>
      </a>
      <ScenePicker lang={lang}/>
    </footer>
    <ModalPresence open={help} onClose={()=>setHelp(false)} label={helpLabel}>
      <div className="entry-instructions">
        <button className="modal-close" onClick={()=>setHelp(false)} aria-label={en?"Close":"Закрыть"}><XIcon size={20}/></button>
        <h2>{helpLabel}</h2>
        <ol>{(en?["Open the bot using the Telegram button, or scan the QR code on a computer.","Select Start in the Vector chat to approve this sign-in.","Return to this page. Your catalog opens automatically."]:["Открой бота кнопкой входа. На компьютере можно отсканировать QR-код телефоном.","Нажми «Запустить» в чате с Vector и подтверди вход.","Вернись на эту страницу. Каталог откроется автоматически."]).map(line=><li key={line}>{line}</li>)}</ol>
        <button type="button" className="v-action primary" onClick={()=>setHelp(false)}>{en?"Got it":"Понятно"}</button>
      </div>
    </ModalPresence>
  </main>;
}
