"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowClockwiseIcon, CameraIcon, CheckCircleIcon, CircleNotchIcon,
  RobotIcon, TelegramLogoIcon, XIcon,
} from "@phosphor-icons/react";
import { ModalPresence } from "./ModalPresence";
import { QrLogin } from "./QrLogin";
import { QrScanner, scanCode } from "./QrScanner";
import { haptic } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";

type Challenge = { id: string; code: string; expires_at: string };

/** One sign-in sheet: QR for another device, the bot deep link and code approval. */
export function LoginSheet({ open, lang, onClose, onSignedIn }: {
  open: boolean; lang: Lang; onClose: () => void; onSignedIn: () => void;
}) {
  const en = lang === "en";
  const [challenge, setChallenge] = useState<Challenge>();
  const [bot, setBot] = useState("");
  const [error, setError] = useState<"expired" | "network" | null>(null);
  const [mode, setMode] = useState<"qr" | "code">("qr");
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<"" | "approved" | "unknown">("");
  const alive = useRef(true);

  const load = useCallback(async () => {
    setError(null); setNote(""); setChallenge(undefined); setCode("");
    try {
      const res = await fetch("/api/auth/telegram/bot?return_url=" + encodeURIComponent(location.pathname + location.search), { method: "POST", cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json() as { challenge?: Challenge; already_auth?: boolean };
      if (data.already_auth) { onSignedIn(); return; }
      if (!data.challenge?.code) throw new Error();
      const profile = await fetch("/api/tg-bot?login=1", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
      if (!alive.current) return;
      setBot(typeof profile?.username === "string" && /^[a-z0-9_]+$/i.test(profile.username) ? profile.username : "");
      setChallenge(data.challenge);
    } catch { if (alive.current) setError("network"); }
  }, [onSignedIn]);

  useEffect(() => {
    alive.current = true;
    if (open) void load();
    return () => { alive.current = false; };
  }, [open, load]);

  // Poll the challenge while the sheet is open: a QR scan or a bot tap approves it.
  useEffect(() => {
    if (!open || !challenge || error) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let inFlight = false;
    const poll = async () => {
      if (controller.signal.aborted || inFlight || document.hidden) return;
      inFlight = true;
      window.clearTimeout(timer);
      let delay = 1800;
      try {
        const res = await fetch("/api/auth/telegram/bot?id=" + encodeURIComponent(challenge.id), { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (data.status === "approved") { haptic("success"); onSignedIn(); return; }
        if (data.status === "expired" || data.status === "consumed") { setError("expired"); return; }
      } catch { delay = 4500; } finally { inFlight = false; }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, delay);
    };
    void poll();
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
    return () => {
      controller.abort(); window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll); window.removeEventListener("focus", poll);
    };
  }, [open, challenge, error, onSignedIn]);

  /** Approves this device from an already signed-in device: paste or scan a code. */
  const submitCode = async (value: string) => {
    const cleaned = scanCode(value);
    if (!cleaned) { setNote("unknown"); haptic("error"); return false; }
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/auth/telegram/approve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: cleaned }) });
      if (!res.ok) throw new Error();
      setNote("approved"); setCode(""); setScan(false); haptic("success");
      return true;
    } catch { setNote("unknown"); haptic("error"); return false; }
    finally { setBusy(false); }
  };

  const short = challenge?.code.slice(-6).toUpperCase();
  const link = bot ? `https://t.me/${bot}?start=login_${challenge?.code}` : `https://t.me/${bot}`;
  const native = bot && challenge ? `https://t.me/${bot}?startapp=web_${challenge.code}` : "";
  const title = en ? "Sign in with Telegram" : "Вход через Telegram";
  return <>
    <ModalPresence open={open} onClose={onClose} label={title} busy={busy}>
      <section className="qr-card qr-login-sheet">
        <button className="modal-close" aria-label={en ? "Close" : "Закрыть"} onClick={onClose}><XIcon size={20} /></button>
        <h2>{title}</h2>
        <div className="qr-mode" role="tablist" aria-label={en ? "Sign-in method" : "Способ входа"}>
          <button type="button" role="tab" aria-selected={mode === "qr"} onClick={() => setMode("qr")}>{en ? "QR code" : "QR-код"}</button>
          <button type="button" role="tab" aria-selected={mode === "code"} onClick={() => setMode("code")}>{en ? "Another device" : "Другое устройство"}</button>
        </div>

        {error ? <div className="qr-body">
          <p>{error === "expired" ? (en ? "This sign-in has expired." : "Время входа истекло.") : (en ? "Could not reach Telegram." : "Не удалось связаться с Telegram.")}</p>
          <button className="v-action primary" onClick={() => void load()}><ArrowClockwiseIcon size={20} />{en ? "Get a new code" : "Новый код"}</button>
        </div> : !challenge || !native ? <div className="qr-body">
          <CircleNotchIcon size={30} className="qr-spin" /><p>{en ? "Preparing a sign-in…" : "Готовим вход…"}</p>
        </div> : mode === "qr" ? <div className="qr-body">
          <QrLogin value={native} label={en ? "Scan to sign in with Telegram" : "Сканируй, чтобы войти через Telegram"} />
          <p className="qr-code-text"><span>{en ? "Code" : "Код"}</span>{short}</p>
          <div className="qr-steps">
            <p><b>1</b>{en ? "Open the camera in Telegram, or use the camera button below." : "Открой камеру в Telegram или нажми кнопку камеры ниже."}</p>
            <p><b>2</b>{en ? "Scan the code and confirm the sign-in." : "Сканируй код и подтверди вход."}</p>
            <p><b>3</b>{en ? "This page signs in by itself." : "Эта страница войдёт сама."}</p>
          </div>
          <div className="qr-actions">
            <button type="button" className="v-action ghost" onClick={() => setScan(true)}><CameraIcon size={19} />{en ? "Scan with camera" : "Сканировать камерой"}</button>
            <a className="v-action primary" href={link} target="_blank" rel="noreferrer"><TelegramLogoIcon size={20} weight="fill" />{en ? "Confirm in the bot" : "Подтвердить в боте"}</a>
          </div>
          <p className="qr-state" role="status"><CircleNotchIcon size={16} className="qr-spin" />{en ? "Waiting for confirmation" : "Ждём подтверждения"}</p>
        </div> : <div className="qr-body">
          <p>{en ? "Already signed in on your phone? Type the short code from that page or scan its QR code." : "Уже вошёл с телефона? Введи короткий код с той страницы или сканируй её QR-код."}</p>
          <form className="qr-code-form" onSubmit={(event) => { event.preventDefault(); void submitCode(code); }}>
            <label htmlFor="qr-code-input">{en ? "Sign-in code" : "Код входа"}</label>
            <div>
              <input id="qr-code-input" value={code} onChange={event => setCode(event.target.value.toUpperCase())}
                inputMode="text" autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false}
                placeholder="A1B2C3" maxLength={32} />
              <button type="submit" className="v-action primary" disabled={!code.trim() || busy}>{busy ? "…" : (en ? "Confirm" : "Подтвердить")}</button>
            </div>
          </form>
          <button type="button" className="v-action ghost" onClick={() => setScan(true)}><CameraIcon size={19} />{en ? "Scan the QR code" : "Сканировать QR-код"}</button>
          <p className="qr-state" data-state={note === "approved" ? "approved" : note === "unknown" ? "expired" : undefined} role="status">
            {note === "approved" && <><CheckCircleIcon size={18} weight="fill" />{en ? "Device approved. Go back to that page." : "Устройство подтверждено. Вернись на ту страницу."}</>}
            {note === "unknown" && (en ? "Code not found or already used" : "Код не найден или уже использован")}
          </p>
        </div>}
        {short && !error && <p className="qr-hint">{en ? "Code" : "Код"} <b>{short}</b> · {en ? "this code signs you in, keep it private." : "код открывает доступ к аккаунту, не пересылай его."}</p>}
      </section>
    </ModalPresence>
    <QrScanner open={scan} lang={lang} onClose={() => setScan(false)} onCode={submitCode} />
  </>;
}
