"use client";

import { useState } from "react";
import { TelegramLogoIcon, QrCodeIcon } from "@phosphor-icons/react";
import { LoginSheet } from "./LoginSheet";
import { haptic } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";

/** Entry point kept for every place that asks to sign in: one themed sheet. */
export function TelegramLoginButton({compact=false,lang="ru",returnUrl}:{compact?:boolean;lang?:Lang;returnUrl?:string}) {
  const en=lang==="en";
  const [open,setOpen]=useState(false);
  const target = returnUrl ?? (typeof window==="undefined" ? "/" : location.pathname+location.search);
  const done=()=>{window.location.replace(target)};
  return <div className={"sign-in"+(compact?" compact":"")}>
    <div className="signin-row">
      <button type="button" className="v-action primary" onClick={()=>{haptic("light");setOpen(true)}}>
        <TelegramLogoIcon size={24} weight="fill"/>{en?"Sign in with Telegram":"Войти через Telegram"}
      </button>
      {!compact&&<button className="v-icon v-glass qr-trigger" type="button" title={en?"Sign in by QR code":"Войти по QR-коду"}
        aria-label={en?"Sign in by QR code":"Войти по QR-коду"} onClick={()=>{haptic("light");setOpen(true)}}>
        <QrCodeIcon size={26} weight="bold"/>
      </button>}
    </div>
    <LoginSheet open={open} lang={lang} onClose={()=>setOpen(false)} onSignedIn={done}/>
  </div>;
}
