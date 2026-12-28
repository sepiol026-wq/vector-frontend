"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowsClockwiseIcon, DesktopIcon, DeviceMobileIcon, GlobeIcon,
  SignOutIcon, TelegramLogoIcon, TrashIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { ModalPresence } from "./ModalPresence";
import { json } from "@/lib/catalog";
import { haptic } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";

type Session = {
  id: string;
  provider: string;
  user_agent: string | null;
  ip: string | null;
  created_at: string;
  last_seen_at: string;
  current: boolean;
};

function parseAgent(ua: string | null) {
  const text = ua ?? "";
  const device = /iPhone/i.test(text) ? "iPhone" : /iPad/i.test(text) ? "iPad" : /Android/i.test(text) ? "Android" : /Macintosh|Mac OS/i.test(text) ? "Mac" : /Windows/i.test(text) ? "Windows" : /Linux/i.test(text) ? "Linux" : "";
  const browser = /Telegram/i.test(text) ? "Telegram" : /Edg\//i.test(text) ? "Edge" : /OPR\//i.test(text) ? "Opera" : /Chrome\//i.test(text) ? "Chrome" : /Safari\//i.test(text) ? "Safari" : /Firefox\//i.test(text) ? "Firefox" : "";
  return { device, browser, small: !device && !browser };
}

function providerLabel(session: Session, lang: Lang) {
  const en = lang === "en";
  switch (session.provider) {
    case "miniapp": return en ? "Telegram Mini App" : "Telegram Mini App";
    case "oidc": return en ? "Browser sign-in" : "Вход через браузер";
    case "bot": return en ? "Bot link" : "Ссылка из бота";
    default: return parseAgent(session.user_agent).browser || (en ? "Browser" : "Браузер");
  }
}

function deviceName(session: Session, lang: Lang) {
  const en = lang === "en";
  const agent = parseAgent(session.user_agent);
  if (agent.small) return providerLabel(session, lang);
  const head = [agent.browser, agent.device].filter(Boolean).join(" · ");
  return head || providerLabel(session, lang);
}

function when(value: string, lang: Lang) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const en = lang === "en";
  const diff = Date.now() - date.getTime();
  const minute = 60_000, hour = 3_600_000, day = 86_400_000;
  if (diff < minute) return en ? "just now" : "только что";
  if (diff < hour) return en ? `${Math.round(diff / minute)} min ago` : `${Math.round(diff / minute)} мин назад`;
  if (diff < day) return en ? `${Math.round(diff / hour)} h ago` : `${Math.round(diff / hour)} ч назад`;
  return date.toLocaleDateString(lang === "en" ? "en-GB" : "ru-RU", { day: "numeric", month: "short", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

export function Sessions({ lang, refreshKey = 0 }: { lang: Lang; refreshKey?: number }) {
  const en = lang === "en";
  const [items, setItems] = useState<Session[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const [confirmOthers, setConfirmOthers] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = await json<{ sessions: Session[] }>("/api/me/sessions");
      setItems(data.sessions);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);

  useEffect(() => {
    const visible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", visible);
    return () => { document.removeEventListener("visibilitychange", visible); window.removeEventListener("focus", visible); };
  }, [load]);

  async function drop(session: Session) {
    if (busy) return;
    setBusy(session.id);
    try {
      await json("/api/me/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: session.id }) });
      setItems(old => (old ?? []).filter(s => s.id !== session.id));
      haptic("success");
      toast.success(en ? "Device signed out" : "Устройство вышло из аккаунта");
    } catch { toast.error(en ? "Try again later" : "Попробуй ещё раз позже"); }
    finally { setBusy(""); }
  }

  async function dropOthers() {
    if (busy) return;
    setBusy("others");
    try {
      const data = await json<{ removed: number }>("/api/me/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ others: true }) });
      setItems(old => (old ?? []).filter(s => s.current));
      setConfirmOthers(false);
      haptic("success");
      toast.success(data.removed ? (en ? "Other devices signed out" : "Остальные устройства вышли из аккаунта") : (en ? "No other devices" : "Других устройств нет"));
    } catch { toast.error(en ? "Try again later" : "Попробуй ещё раз позже"); }
    finally { setBusy(""); }
  }

  const others = (items ?? []).filter(s => !s.current).length;
  const row = (session: Session) => {
    const title = deviceName(session, lang);
    const provider = providerLabel(session, lang);
    return <li key={session.id} className="session-row" data-current={session.current || undefined}>
      <span className="session-icon" aria-hidden="true">
        {session.provider === "miniapp" ? <DeviceMobileIcon size={22} weight="duotone" />
          : session.provider === "oidc" ? <TelegramLogoIcon size={22} weight="duotone" />
          : session.provider === "bot" ? <TelegramLogoIcon size={22} weight="duotone" />
          : parseAgent(session.user_agent).device ? <DesktopIcon size={22} weight="duotone" /> : <GlobeIcon size={22} weight="duotone" />}
      </span>
      <span className="session-text">
        <b>{title}{session.current && <i>{en ? "this device" : "это устройство"}</i>}</b>
        <small>{provider} · {when(session.last_seen_at, lang)}</small>
        {session.ip && <code>{session.ip.replace(/^::ffff:/, "")}</code>}
      </span>
      {!session.current && <button type="button" className="session-drop" onClick={() => void drop(session)} disabled={!!busy}
        aria-label={(en ? "Sign out " : "Выйти на ") + title} title={en ? "Sign out this device" : "Выйти на этом устройстве"}>
        {busy === session.id ? <ArrowsClockwiseIcon size={18} className="qr-spin" /> : <TrashIcon size={18} />}
      </button>}
    </li>;
  };

  return <section className="v-pane account-sessions">
    <div className="sessions-head">
      <h2><DesktopIcon size={22} weight="duotone" />{en ? "Devices" : "Устройства"}</h2>
      <button type="button" className="sessions-refresh" onClick={() => void load()} aria-label={en ? "Refresh the list" : "Обновить список"}>
        <ArrowsClockwiseIcon size={18} />
      </button>
    </div>
    <p>{en ? "Where your account is signed in now. Sign out anything you do not recognise." : "Где сейчас открыт твой аккаунт. Выйди везде, где не узнаёшь устройство."}</p>
    {failed && !items ? <div className="session-empty" role="alert">
      <span>{en ? "Could not load devices." : "Не удалось загрузить устройства."}</span>
      <button type="button" className="v-text-link" onClick={() => void load()}>{en ? "Try again" : "Ещё раз"}</button>
    </div> : !items ? <div className="session-list" aria-busy="true">
      <span className="v-skeleton" /><span className="v-skeleton" />
    </div> : <ul className="session-list">
      {items.map(row)}
      {!items.length && <li className="session-empty">{en ? "No active sessions." : "Активных сессий нет."}</li>}
    </ul>}
    {others > 0 && <button type="button" className="v-action ghost sessions-all" onClick={() => setConfirmOthers(true)} disabled={!!busy}>
      <SignOutIcon size={19} />{en ? `Sign out other devices (${others})` : `Выйти на остальных (${others})`}
    </button>}
    <ModalPresence open={confirmOthers} onClose={() => setConfirmOthers(false)} busy={busy === "others"} label={en ? "Sign out other devices?" : "Выйти на остальных устройствах?"}>
      <div>
        <h2>{en ? "Sign out other devices?" : "Выйти на остальных устройствах?"}</h2>
        <p>{en ? "Other phones, tablets and browsers will need to sign in again. This device stays signed in." : "Остальным телефонам, планшетам и браузерам придётся войти заново. Это устройство останется в аккаунте."}</p>
        <div className="vector-actions">
          <button type="button" onClick={() => setConfirmOthers(false)} disabled={busy === "others"}>{en ? "Cancel" : "Отмена"}</button>
          <button type="button" className="vector-action-danger" onClick={() => void dropOthers()} disabled={busy === "others"}>
            {busy === "others" ? "…" : (en ? "Sign out" : "Выйти")}
          </button>
        </div>
      </div>
    </ModalPresence>
  </section>;
}
