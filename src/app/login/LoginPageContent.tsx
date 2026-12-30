"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRightIcon, GithubLogoIcon, QuestionIcon, QrCodeIcon, XIcon } from "@phosphor-icons/react";
import { safeReturnUrl } from "@/lib/return-url";
import { Landscape, ScenePicker } from "@/components/Scenes";
import { Language, Wordmark } from "@/components/NavBar";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";
import { LoginRequest } from "@/components/LoginSheet";
import { bootstrapMiniAppSession, isMiniApp } from "@/components/MiniAppAuth";
import { ModalPresence } from "@/components/ModalPresence";
import type { Lang } from "@/lib/lang";
import "./welcome.css";

export function LoginPageContent({initialLang="ru",knownGuest=false,standalone=false}: {initialLang?:Lang;knownGuest?:boolean;standalone?:boolean}) {
  const router=useRouter();
  const params=useSearchParams();
  const back=safeReturnUrl(params.get("return_url"));
  const destination=back.startsWith("/login")?"/search":back;
  const [register,setRegister]=useState(params.get("mode")==="register");
  const error=params.get("error");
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
  const waiting=status==="start"||status==="mini";
  const target=knownGuest&&!waiting ? location.pathname+location.search : destination;
  const auth = <div className="entry-auth">
    {waiting ? <div className="v-action primary entering" role="status">{status==="mini"?(en?"Opening Vector…":"Открываем Vector…"):(en?"Sign in with Telegram":"Войти через Telegram")}</div>
      : <TelegramLoginButton returnUrl={target} lang={lang} inlineQr={standalone} register={register}/>}
    {error&&<p role="alert" className="v-feedback">{error==="link_required"?(en?"Use the bot for your first sign-in.":"Для первого входа используй бота."):error==="cancelled"?(en?"Sign-in cancelled.":"Вход отменён."):(en?"Could not finish sign-in. Please try again.":"Вход не завершён. Попробуй ещё раз.")}</p>}
    {status==="failed"&&<p role="alert" className="v-feedback">{en?"Open the app again in Telegram or sign in via the bot.":"Открой Mini App заново или войди через бота."}</p>}
    {!waiting && <div className="access-switch">{register?(en?"Already a member?":"Есть аккаунт?"):(en?"New here?":"Впервые здесь?")}{" "}
      <button type="button" onClick={()=>setRegister(!register)}>{register?(en?"Sign in":"Войти"):(en?"Create account":"Создать аккаунт")}</button>
    </div>}
  </div>;
  return <main className={"welcome"+(standalone?" welcome-access":"")}>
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
    {standalone ? <section className="access-panel">
      <div className="access-intro">
        <h1>{register?(en?"Join Vector":"Создать аккаунт"):(en?"Sign in to Vector":"Войти в Vector")}</h1>
        <p>{register?(en?"We use your Telegram profile. If you already have an account, we’ll open it.":"Используем твой профиль Telegram. Если аккаунт уже есть, откроем его."):
          (en?"Continue with Telegram or confirm the sign-in in our bot.":"Войди через Telegram или подтверди вход в боте.")}</p>
        {auth}
      </div>
      {!register && <div className="access-qr">
        <h2><QrCodeIcon size={21} weight="bold"/>{en?"Sign in by QR":"Войти по QR-коду"}</h2>
        {!waiting && <LoginRequest method="qr" lang={lang} target={target}/>}
      </div>}
    </section> : <section className="entry-main">
      <h1>{register ? <>{en?"Join":"Создай"}<br/><span>{en?"Vector":"аккаунт"}</span></> : <>{en?"Modules for":"Модули для"}<br/><span>{en?"your userbot":"юзерботов"}</span></>}</h1>
      <p className="entry-intro">{register ? (en?"Use your Telegram profile. If you already have an account, we’ll open it.":"Используем твой профиль Telegram. Если аккаунт уже есть, откроем его."):(en?"Find, review and install modules for Heroku and Hotaru.":"Ищи по задаче, смотри код и устанавливай модули для Heroku и Hotaru.")}</p>
      {auth}
    </section>}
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
        <ol>{(en?[
          "Sign in with Telegram to use its official authorization page. The first sign-in creates your profile.",
          "Via bot opens a private chat. Press Start, check the code, confirm and return to Vector.",
          "Already signed in on your phone? Open Profile → Scan QR and scan the code on the other screen."
        ]:[
          "«Войти через Telegram» откроет страницу авторизации Telegram. При первом входе создадим профиль.",
          "«Через бота» откроет личный чат. Нажми «Запустить», сверь код, подтверди вход и вернись в Vector.",
          "Уже вошёл на телефоне? Открой «Профиль → Сканировать QR» и наведи камеру на код с другого экрана."
        ]).map(line=><li key={line}>{line}</li>)}</ol>
        <button type="button" className="v-action primary" onClick={()=>setHelp(false)}>{en?"Got it":"Понятно"}</button>
      </div>
    </ModalPresence>
  </main>;
}
