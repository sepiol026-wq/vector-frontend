"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import { NavBar } from "@/components/NavBar";
import { DeveloperPanel, type AbuseSummary } from "@/components/DeveloperPanel";
import { RippleButton } from "@/components/RippleButton";
import { toast } from "sonner";
import { CodeIcon } from "@phosphor-icons/react";
import "./dev.css";

type WebUser = {
  id: string; telegram_id: string; username: string | null;
  first_name: string | null; last_name: string | null;
  photo_url: string | null; display_name: string;
};

type AbuseFlag = {
  id: string; module_id: string; module_name: string; github_owner: string;
  pattern: string; severity: number; vote_count: number;
  ip: string | null; fingerprint: string | null;
  details: any; reviewed: boolean; reviewed_by: string | null;
  reviewed_at: string | null; created_at: string;
};

type ModuleCard = {
  id: string; name: string; class_name: string; developer: string;
  description: string; locales?: Record<string,string>; banner: string | null;
  version: string; likes: number; dislikes: number; comments_count?: number;
  score?: number; source_owner: string; source_url: string;
  source_raw_url?: string; source_download_url?: string;
  is_official_developer?: boolean; developer_badge?: "official" | null; tags?: string[];
  hidden?: boolean;
  commands?: string[];
  dependencies?: string[];
  changelog?: string;
  raw_code_size?: number;
  created_at?: string;
  updated_at?: string;
};

function getLang(): "ru" | "en" {
  const match = document.cookie.match(/(?:^|;\s*)vector_lang=([^;]*)/);
  return match?.[1] === "en" ? "en" : "ru";
}

type DevPageProps = {
  initialUser?: WebUser | null;
  initialModules?: ModuleCard[];
  initialFlags?: AbuseFlag[];
  initialSummary?: AbuseSummary | null;
  initialBotUsername?: string;
  initialLoadError?: boolean;
  initialFlagsError?: boolean;
};

export default function DevPageClient({ initialUser, initialModules, initialFlags, initialSummary, initialBotUsername, initialLoadError, initialFlagsError }: DevPageProps) {
  const router = useRouter();
  const [lang, setLang] = useState<"ru" | "en">("ru");
  const [user, setUser] = useState<WebUser | null>(initialUser ?? null);
  const [modules, setModules] = useState<ModuleCard[]>(initialModules ?? []);
  const [loading, setLoading] = useState(initialModules === undefined);
  const [loadError, setLoadError] = useState(initialLoadError ?? false);
  const [hidingModules, setHidingModules] = useState<Set<string>>(new Set());
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsDays, setAnalyticsDays] = useState(7);
  const [perModuleAnalytics, setPerModuleAnalytics] = useState<Record<string, any>>({});
  const [perModuleLoading, setPerModuleLoading] = useState<Set<string>>(new Set());
  const [abuseFlags, setAbuseFlags] = useState<AbuseFlag[]>(initialFlags ?? []);
  const [abuseSummary, setAbuseSummary] = useState<AbuseSummary | null>(initialSummary ?? null);
  const [flagsLoading, setFlagsLoading] = useState(initialFlags === undefined);
  const [flagsError, setFlagsError] = useState(initialFlagsError ?? false);
  const analyticsRequest = useRef<AbortController | null>(null);
  useEffect(() => () => analyticsRequest.current?.abort(), []);
  const [botUsername, setBotUsername] = useState(initialBotUsername ?? "");

  useEffect(() => {
    setLang(getLang());
    const onLang = (e: CustomEvent) => setLang(e.detail);
    window.addEventListener("vector-lang-change", onLang as EventListener);
    return () => window.removeEventListener("vector-lang-change", onLang as EventListener);
  }, []);
  const fetchFlags = useCallback(() => {
    setFlagsLoading(true);
    setFlagsError(false);
    fetch("/api/me/abuse-flags?reviewed=false", { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(data => {
        if (!Array.isArray(data.flags)) throw new Error("Invalid reports");
        if (!data.summary || !["total", "modules", "ip_cluster", "fp_cluster", "velocity_anomaly", "new_account_brigade"].every(key => Number.isInteger(data.summary[key]) && data.summary[key] >= 0)) throw new Error("Invalid summary");
        setAbuseFlags(data.flags);
        setAbuseSummary(data.summary);
      })
      .catch(() => setFlagsError(true))
      .finally(() => setFlagsLoading(false));
  }, []);
  useEffect(() => {
    if (initialUser === undefined) {
      fetch("/api/me", { credentials: "include" })
        .then(r => r.ok ? r.json() : Promise.reject(r.status))
        .then(data => { if (!data.github_verified) { router.push("/"); return; } setUser(data.user); })
        .catch((status) => { if (status === 401) router.push("/login"); });
    }
    if (initialModules === undefined) {
      setLoadError(false);
      fetch("/api/me/modules", { credentials: "include" })
        .then(r => r.ok ? r.json() : Promise.reject(r.status))
        .then(data => { setModules(data.modules || []); setLoadError(false); setLoading(false); })
        .catch(() => { setLoadError(true); setLoading(false); });
    }
    if (initialFlags === undefined) fetchFlags();
    if (initialBotUsername === undefined) {
      fetch("/api/tg-bot")
        .then(r => r.ok ? r.json() : Promise.reject(r.status))
        .then(data => { setBotUsername(data.username || ""); })
        .catch(() => {});
    }
  }, []);

  const handleToggleModule = useCallback(async (id: string, hidden: boolean) => {
    setHidingModules(prev => { const next = new Set(prev); next.add(id); return next; });
    try {
      const r = await fetch("/api/me/modules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module_id: id, hidden })
      });
      if (!r.ok) throw new Error("failed");
      setModules(prev => prev.map(m => m.id === id ? { ...m, hidden } as ModuleCard : m));
      toast.success(hidden ? (lang === "en" ? "Module hidden" : "Модуль скрыт") : (lang === "en" ? "Module restored" : "Модуль возвращён"));
    } catch {
      toast.error(lang === "en" ? "Failed to update module" : "Не удалось обновить модуль");
    } finally {
      setHidingModules(prev => { const next = new Set(prev); next.delete(id); return next; });
    }
  }, [lang]);

  const handleFetchAnalytics = useCallback((days: number) => {
    analyticsRequest.current?.abort();
    const request = new AbortController();
    analyticsRequest.current = request;
    setAnalyticsDays(days);
    setAnalyticsLoading(true);
    fetch(`/api/me/analytics?days=${days}`, { credentials: "include", signal: request.signal })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(data => { if (!request.signal.aborted) { setAnalyticsData(data); setAnalyticsLoading(false); } })
      .catch(() => { if (!request.signal.aborted) { setAnalyticsData({ error: true }); setAnalyticsLoading(false); } });
  }, []);

  const handlePerModuleAnalytics = useCallback((moduleId: string, days: number) => {
    setPerModuleLoading(prev => { const s = new Set(prev); s.add(moduleId); return s; });
    fetch(`/api/me/modules/${moduleId}/analytics?days=${days}`, { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(data => {
        setPerModuleAnalytics(prev => ({ ...prev, [moduleId]: data }));
        setPerModuleLoading(prev => { const s = new Set(prev); s.delete(moduleId); return s; });
      })
      .catch(() => { setPerModuleAnalytics(prev => ({ ...prev, [moduleId]: { error: true } })); setPerModuleLoading(prev => { const s = new Set(prev); s.delete(moduleId); return s; }); });
  }, []);

  const handleReviewFlag = useCallback((flagId: string) => {
    fetch(`/api/me/abuse-flags?id=${flagId}`, { method: "PATCH", credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(() => { fetchFlags(); toast.success(lang === "en" ? "Flag reviewed" : "Сигнал отмечен просмотренным"); })
      .catch(() => { toast.error(lang === "en" ? "Failed to review flag" : "Не удалось отметить сигнал"); });
  }, [lang, fetchFlags]);

  return (
    <main className="app-shell dev-shell">

      <NavBar
        user={user ? { display_name: user.display_name, username: user.username, photo_url: user.photo_url } : null}
        tabs={[
          { label: lang === "en" ? "Catalog" : "Каталог", href: "/" },
          { label: lang === "en" ? "Collections" : "Коллекции", href: "/?tab=collections" },
          { label: lang === "en" ? "Stats" : "Статистика", href: "/?tab=stats" },
        ]}
        backHref="/"
        lang={lang}
        onUserClick={() => router.push("/?tab=profile")}
      />

      <section className="dev-hero">
        <span className="dev-kicker"><CodeIcon size={14} weight="bold" /> Vector · Developer</span>
        <h1>{lang === "en" ? "Developer Panel" : "Панель разработчика"}</h1>
        <p>{lang === "en" ? "Manage your modules, toggle visibility, track analytics and review vote signals." : "Управляй модулями, скрывай их, следи за аналитикой и проверяй сигналы накрутки."}</p>
      </section>

      {loading ? (
        <section className="dev-skeleton" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="dev-skeleton-row">
              <div className="dev-skeleton-line" />
              <div className="dev-skeleton-line" />
            </div>
          ))}
        </section>
      ) : loadError ? (
        <section className="dev-empty" role="alert"><h2>{lang === "en" ? "Modules could not be loaded" : "Не удалось загрузить модули"}</h2><p>{lang === "en" ? "Check your connection and reload the page." : "Проверь соединение и обнови страницу."}</p><RippleButton onClick={() => window.location.reload()}>{lang === "en" ? "Try again" : "Повторить"}</RippleButton></section>
      ) : modules.length ? (
        <section className="dev-content">
          <DeveloperPanel
            modules={modules}
            lang={lang}
            hidingModules={hidingModules}
            onToggleModule={handleToggleModule}
            analyticsData={analyticsData}
            analyticsLoading={analyticsLoading}
            analyticsDays={analyticsDays}
            onFetchAnalytics={handleFetchAnalytics}
            perModuleAnalytics={perModuleAnalytics}
            perModuleLoading={perModuleLoading}
            onPerModuleAnalytics={handlePerModuleAnalytics}
            abuseFlags={abuseFlags}
            abuseSummary={abuseSummary}
            flagsLoading={flagsLoading}
            flagsError={flagsError}
            onFetchFlags={fetchFlags}
            onReviewFlag={handleReviewFlag}
          />
        </section>
      ) : (
        <section className="dev-empty">
          <h2>{lang === "en" ? "No modules" : "Нет модулей"}</h2>
          <p>{lang === "en" ? "Upload modules to get started." : "Загрузи модули чтобы начать."}</p>
          <RippleButton
            className="v-action primary"
            disabled={!botUsername}
            onClick={() => window.open(`https://t.me/${botUsername}`, "_blank")}
          >
            {botUsername ? `@${botUsername}` : (lang === "en" ? "Open Bot" : "Открыть бота")}
          </RippleButton>
        </section>
      )}

    </main>
  );
}
