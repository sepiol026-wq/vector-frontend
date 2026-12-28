"use client";

import "./scan-quota.css";

export type SecurityQuota = {
  limit: number;
  remaining: number;
  used?: number;
  day_key?: string;
  reset_at?: string;
};

export function ScanQuota({ quota, lang, loading = false, error = false }: {
  quota: SecurityQuota | null;
  lang: "ru" | "en";
  loading?: boolean;
  error?: boolean;
}) {
  const en = lang === "en";
  const title = en ? "Security scans" : "Проверки безопасности";
  const valid = quota && Number.isFinite(quota.limit) && quota.limit >= 0 && Number.isFinite(quota.remaining) && quota.remaining >= 0 && quota.remaining <= quota.limit;
  const available = !loading && !error && valid;
  const reset = available && quota.reset_at ? new Date(quota.reset_at) : null;
  const resetText = reset && !Number.isNaN(reset.getTime()) ? new Intl.DateTimeFormat(en ? "en-GB" : "ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23" }).format(reset) : null;
  const remainingText = available ? (en ? `${quota.remaining} of ${quota.limit} scans remaining` : `Осталось ${quota.remaining} из ${quota.limit} проверок`) : "";

  return <section className="scan-quota" data-state={loading ? "loading" : error ? "error" : !valid ? "unavailable" : quota.remaining === 0 ? "exhausted" : "available"} aria-label={title} aria-busy={loading}>
    <div className="scan-quota-heading"><span>{title}</span>{available ? <span className="scan-quota-count" aria-label={remainingText}><strong>{quota.remaining}</strong><span>{en ? `of ${quota.limit} left` : `из ${quota.limit} осталось`}</span></span> : null}</div>
    <div role="status" aria-live="polite">
      {available ? <>
        <progress className="scan-quota-meter" max={quota.limit || 1} value={quota.remaining} aria-label={remainingText} />
        {quota.remaining === 0 ? <p className="scan-quota-empty">{en ? "Daily limit reached" : "Дневной лимит исчерпан"}</p> : null}
        {resetText ? <p className="scan-quota-reset">{en ? "Resets " : "Обновится "}<time dateTime={quota.reset_at}>{resetText} UTC</time></p> : null}
      </> : <><div className="scan-quota-placeholder" aria-hidden="true" /><p className="scan-quota-reset">{loading ? (en ? "Loading remaining scans…" : "Загружаем остаток проверок…") : error ? (en ? "Could not load the limit. Try again later." : "Не удалось загрузить лимит. Попробуйте позже.") : (en ? "Scan limit unavailable" : "Лимит проверок недоступен")}</p></>}
    </div>

  </section>;
}
