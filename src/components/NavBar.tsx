"use client";

import { Liquid } from "./Liquid";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createRipple } from "@/lib/ripple";
import { UserAvatar } from "@/components/UserAvatar";

type WebUser = {
  display_name: string;
  username: string | null;
  photo_url: string | null;
};

type Tab = {
  label: string;
  href?: string;
  active?: boolean;
  onClick?: () => void;
};

type Props = {
  user?: WebUser | null;
  tabs: Tab[];
  backHref?: string;
  lang: "ru" | "en";
  onUserClick?: () => void;
};

export function NavBar({ user: serverUser, tabs, backHref, lang, onUserClick }: Props) {
  const router = useRouter();
  const [user, setUser] = useState(serverUser);
  useEffect(() => { setUser(serverUser); }, [serverUser]);
  useEffect(() => {
    if (!serverUser) return;
    const controller = new AbortController();
    let last = 0;
    const refresh = async () => {
      if (document.hidden || Date.now() - last < 60_000) return;
      last = Date.now();
      try {
        const response = await fetch("/api/me", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (controller.signal.aborted || !data.user) return;
        setUser(data.user);
        window.dispatchEvent(new CustomEvent("vector-profile-updated", { detail: data }));
      } catch {}
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [!!serverUser]);
  const [currentLang, setCurrentLang] = useState(lang);

  useEffect(() => {
    router.prefetch("/");
    router.prefetch("/dev");
    router.prefetch("/collections");
  }, [router]);

  const switchLang = useCallback((next: "ru" | "en") => {
    if (next === currentLang) return;
    setCurrentLang(next);
    document.cookie = `vector_lang=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    window.dispatchEvent(new CustomEvent("vector-lang-change", { detail: next }));

    const path = window.location.pathname;
    if (path.startsWith("/modules/") || path.startsWith("/developers/") || path === "/login" || path.startsWith("/collections/") || path === "/banned") {
      router.refresh();
    }
  }, [currentLang, router]);

  return (
    <>
      <header className="glass-bar">
        <div className="gb-left">
          {backHref ? (
            <Link href={backHref} prefetch className="gb-back" aria-label={lang === "en" ? "Back" : "Назад"}>
              ←
            </Link>
          ) : null}
          <Link href={`/`} className="gb-brand">
            <svg width="27" height="25" viewBox="0 0 28 26" fill="currentColor" aria-hidden="true"><path d="M0 2h6l8 15L22 2h6L15 25h-2zM10 2h8l-4 8z"/></svg>
            <span className="gb-label">Vector</span>
          </Link>
        </div>

        <nav className="gb-nav" hidden={!tabs.length} aria-label={lang === "en" ? "Navigation" : "Навигация"}>
          <Liquid index={tabs.findIndex(t=>t.active)} />

          {tabs.map((t, i) => {
            const shape = /каталог|catalog/i.test(t.label) ? "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" : /стат|stats/i.test(t.label) ? "M5 19v-5M12 19V5M19 19V9" : "M5 6h14M8 3h8M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z";
            const item = <><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={shape}/></svg>{t.label}</>;
            const cls = `gb-tab${t.active ? " active" : ""}`;
            if (t.onClick) {
              return <button key={i} className={cls} aria-current={t.active ? "page" : undefined} onMouseDown={(e) => createRipple(e)} onClick={t.onClick}>{item}</button>;
            }
            if (t.href) {
              return <Link key={i} className={cls} aria-current={t.active ? "page" : undefined} href={t.href} prefetch>{item}</Link>;
            }
            return <span key={i} className={cls} aria-current={t.active ? "page" : undefined}>{item}</span>;
          })}
        </nav>

        <div className="gb-right">
          <div className="gb-lang">
            <button className={`gb-lang-btn${currentLang === "ru" ? " active" : ""}`} onMouseDown={(e) => createRipple(e, currentLang === "ru" ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.10)")} onClick={() => switchLang("ru")}>RU</button>
            <button className={`gb-lang-btn${currentLang === "en" ? " active" : ""}`} onMouseDown={(e) => createRipple(e, currentLang === "en" ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.10)")} onClick={() => switchLang("en")}>EN</button>
          </div>
          {user ? (
            <button className="gb-user" onMouseDown={(e) => createRipple(e)} onClick={() => onUserClick ? onUserClick() : router.push(`/?tab=profile`)}>
              <UserAvatar size={36} user={user} className="gb-avatar" />
              <span className="gb-username">@{user.username ?? user.display_name}</span>
            </button>
          ) : null}
        </div>
      </header>

    </>
  );
}
