"use client";

import { useEffect, useState } from "react";
import { ArrowClockwiseIcon, ArrowUpRightIcon, CircleNotchIcon, RobotIcon, XIcon } from "@phosphor-icons/react";
import { ModalPresence } from "./ModalPresence";
import { QrLogin } from "./QrLogin";
import { haptic } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";

type Challenge = { id: string; code: string; expires_at: string };
type Ticket = { challenge: Challenge; bot: string };
type Props = { method: "bot" | "qr"; lang: Lang; target: string; register?: boolean };
type Failure = "expired" | "network" | "limit";

function Countdown({ expires, en }: {expires: number; en: boolean}) {
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((expires - now) / 1000));
  return <span className="access-timer" role="timer" aria-label={en ? "Time left" : "Осталось времени"}>
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8" />
      <circle cx="10" cy="10" r="8" pathLength="300" strokeDasharray={`${Math.min(left,300)} 300`}/>
    </svg>
    {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
  </span>;
}

export function LoginRequest({ method, lang, target, register }: Props) {
  const en = lang === "en";
  const qr = method === "qr";
  const [ticket, setTicket] = useState<Ticket>();
  const [failure, setFailure] = useState<Failure>();
  const [retry, setRetry] = useState(0);
  const [reconnecting,setReconnecting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    let timer: number | undefined, expiry: number | undefined;
    let active = true;
    let polling = false;
    let challenge: Challenge | undefined;
    const finish = (error?: Failure) => {
      if (!active) return;
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(expiry);
      if (error) setFailure(error);
      else {
        haptic("success");
        window.location.replace(target);
      }
    };
    const poll = async () => {
      if (!active || !challenge || document.hidden || polling) return;
      window.clearTimeout(timer);
      polling = true;
      let delay = 1750;
      try {
        const res = await fetch("/api/auth/telegram/bot?id=" + encodeURIComponent(challenge.id), {
          signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]), cache: "no-store",
        });
        if (res.status === 404 || res.status === 410) return finish("expired");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!active) return;
        if (data.status === "approved") return finish();
        if (data.status === "expired" || data.status === "consumed") return finish("expired");
        setReconnecting(false);
      } catch {
        if (active) setReconnecting(true);
        delay = 4000;
      } finally { polling = false; }
      if (active) timer = window.setTimeout(poll, delay);
    };
    const load = async () => {
      const params = new URLSearchParams({method, return_url: target});
      try {
        const res = await fetch("/api/auth/telegram/bot?" + params, {
          method: "POST", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
        });
        if (res.status === 429) return finish("limit");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (data.already_auth) return finish();
        if (!data.challenge?.id || !/^[a-f0-9]{32}$/.test(data.challenge.code)) throw new Error();
        const username = data.bot_username || (await fetch("/api/tg-bot", {signal}).then(r => r.json())).username;
        const bot = String(username || "").replace(/^@/,"");
        if (!/^[a-z0-9_]{3,32}$/i.test(bot)) throw new Error();
        if (!active) return;
        challenge = data.challenge as Challenge;
        const remaining = Date.parse(challenge.expires_at) - Date.now();
        if (!(remaining > 0)) return finish("expired");
        setTicket({challenge,bot});
        expiry = window.setTimeout(() => finish("expired"), remaining);
        timer = window.setTimeout(poll, 1700);
      } catch { finish("network"); }
    };
    // A discarded render (Strict Mode or a fast close) should create no ticket.
    timer = window.setTimeout(load, 0);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
    window.addEventListener("online", poll);
    return () => {
      active = false;
      window.clearTimeout(timer); window.clearTimeout(expiry);
      controller.abort();
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
      window.removeEventListener("online", poll);
    };
  }, [method, target, retry]);

  if (failure) return <div className="access-state">
    <p role="status">{failure === "expired" ? (en ? "This code has expired" : "Код больше не действует")
      : failure === "limit" ? (en ? "Too many requests. Wait a minute." : "Много запросов. Подожди минуту.")
      : (en ? "Couldn’t load the sign-in request" : "Не удалось подготовить вход")}</p>
    <button className="v-action ghost" onClick={()=>{setFailure(undefined);setTicket(undefined);setReconnecting(false);setRetry(v=>v+1)}}>
      <ArrowClockwiseIcon size={19}/>{en ? "Try again" : "Получить новый код"}</button>
  </div>;
  if (!ticket) return <div className="access-state" role="status"><CircleNotchIcon size={28} className="qr-spin"/>
    {en ? "Preparing sign-in…" : "Готовим вход…"}</div>;
  const { challenge, bot } = ticket;
  return <div className="access-body">
    {qr ? <QrLogin value={`https://t.me/${bot}?startapp=web_${challenge.code}`}
      label={en ? "Scan with Vector on a signed-in device" : "Сканируй из профиля Vector на другом устройстве"}/>
      : <div className="access-bot"><RobotIcon size={40} weight="duotone"/></div>}
    <div className="access-match">
      <span>{en ? "Code" : "Код"} <b>{challenge.code.slice(-6).toUpperCase()}</b></span>
      <Countdown expires={Date.parse(challenge.expires_at)} en={en}/>
    </div>
    {qr ? <p>{en ? <>On your phone, open <b>Profile → Scan QR</b> in Vector and confirm the code.</>
      : <>На телефоне открой в Vector <b>Профиль → Сканировать QR</b> и подтверди код.</>}</p>
      : <>
        <p>{en ? "Open the bot, press Start and confirm the same code. Return here to finish."
          : "Открой бота, нажми «Запустить» и подтверди такой же код. Затем вернись сюда."}</p>
        <a className="v-action primary" href={`https://t.me/${bot}?start=${register ? "register" : "login"}_${challenge.code}`}
          target="_blank" rel="noopener noreferrer" onClick={()=>haptic("light")}>
          {en ? "Open bot" : "Открыть бота"}<ArrowUpRightIcon size={19} weight="bold"/></a>
      </>}
    {reconnecting && <small role="status">{en ? "Reconnecting…" : "Возвращаем связь…"}</small>}
  </div>;
}

export function LoginSheet({ open, onClose, ...props }: Props & { open: boolean; onClose: () => void }) {
  const en = props.lang === "en";
  const title = props.method === "qr" ? (en ? "Sign in by QR" : "Войти по QR-коду")
    : props.register ? (en ? "Join via bot" : "Регистрация через бота") : (en ? "Sign in via bot" : "Вход через бота");
  return <ModalPresence open={open} onClose={onClose} label={title}>
    <section className="access-dialog">
      <button className="modal-close" aria-label={en ? "Close" : "Закрыть"} onClick={onClose}><XIcon size={20}/></button>
      <h2>{title}</h2>
      {open && <LoginRequest {...props}/>}
    </section>
  </ModalPresence>;
}
