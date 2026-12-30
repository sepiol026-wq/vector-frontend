"use client";

import { useState } from "react";
import { QrCodeIcon, RobotIcon, TelegramLogoIcon } from "@phosphor-icons/react";
import { LoginSheet } from "./LoginSheet";
import { haptic } from "@/lib/tactile";
import { safeReturnUrl } from "@/lib/return-url";
import type { Lang } from "@/lib/lang";

type Props = { compact?: boolean; lang?: Lang; returnUrl?: string; register?: boolean; inlineQr?: boolean };

export function TelegramLoginButton({compact=false,lang="ru",returnUrl,register=false,inlineQr=false}: Props) {
  const en = lang === "en";
  const [dialog, setDialog] = useState<"qr" | "bot" | null>(null);
  const target = safeReturnUrl(returnUrl ?? (typeof window==="undefined" ? "/" : location.pathname + location.search));
  const open = (method: "qr" | "bot") => { haptic("light"); setDialog(method); };
  return <div className={"sign-in" + (compact ? " compact" : "")} data-inline={inlineQr || undefined}>
    <a className="v-action primary" href={"/api/auth/telegram?return_url="+encodeURIComponent(target)} onClick={()=>haptic("light")}>
      <TelegramLogoIcon size={23} weight="fill"/>
      {register ? (en ? "Join with Telegram" : "Создать через Telegram") : (en ? "Sign in with Telegram" : "Войти через Telegram")}
    </a>
    <div className="access-options">
      <button type="button" className="access-option" onClick={()=>open("bot")}>
        <RobotIcon size={21} weight="duotone"/>{en ? "Via bot" : "Через бота"}
      </button>
      {!inlineQr && <button type="button" className="access-option" onClick={()=>open("qr")}>
        <QrCodeIcon size={20} weight="bold"/>{en ? "QR code" : "QR-код"}
      </button>}
    </div>
    <LoginSheet open={dialog !== null} method={dialog ?? "qr"} register={register} lang={lang}
      target={target} onClose={()=>setDialog(null)}/>
  </div>;
}
