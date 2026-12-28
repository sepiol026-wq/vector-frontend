export type InstallTarget = { developer: string; name: string; platform?: string; slug?: string };
type Status = "mixed" | "ok" | "cancelled" | "error" | "banned" | "unreachable" | "timeout" | "login" | "limited" | "pending" | "offline" | "unconfigured";
type Result = { status: Status; reason?: string };

export async function requestInstall(
  target: InstallTarget,
  signal: AbortSignal,
  onReview: () => void,
): Promise<Result> {
  const platform = target.platform ?? "heroku";
  try {
    const response = await fetch("/api/tg-bot/install", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(target.slug ? { collection_slug: target.slug } : { owner: target.developer, module_name: target.name, platform }),
      signal,
    });
    if (response.status === 401) return { status: "login" };
    if (response.status === 429) return { status: "limited" };
    const start = await response.json().catch(() => null);
    if (!response.ok || !start?.request_id) {
      switch (start?.error) {
        case "mixed_platforms": return { status: "mixed" };
        case "pending": return { status: "pending" };
        case "telegram_unavailable": return { status: "unreachable" };
        case "install_not_configured":
        case "no_bot_token": return { status: "unconfigured" };
        default: return { status: "error" };
      }
    }

    let reviewing = false;
    let retries = 0;
    let deadline = Date.now() + (platform === "hotaru" ? 45000 : 26000);
    const url = "/api/tg-bot/install?id=" + encodeURIComponent(start.request_id);
    for (let i = 0; Date.now() < deadline; i++) {
      await new Promise(resolve => setTimeout(resolve, i < 3 ? 850 : reviewing ? 3000 : 1550));
      signal.throwIfAborted();
      const poll = await fetch(url, { signal, cache: "no-store" }).catch(() => null);
      signal.throwIfAborted();
      if (!poll || poll.status >= 500) {
        if (++retries <= 2) continue;
        return { status: "offline" };
      }
      retries = 0;
      if (poll.status === 401) return { status: "login" };
      if (poll.status === 429) return { status: "limited" };
      if (!poll.ok) return { status: "timeout" };
      const result = await poll.json();
      signal.throwIfAborted();
      if (["ok", "error", "banned", "cancelled"].includes(result.status)) {
        return { status: result.status, reason: typeof result.reason === "string" ? result.reason : undefined };
      }
      if (result.status !== "pending") return { status: "error" };
      if (!reviewing && result.received) {
        reviewing = true;
        deadline = Date.now() + 420000;
        onReview();
      }
    }
    return { status: reviewing ? "timeout" : "unreachable" };
  } catch {
    return { status: signal.aborted ? "cancelled" : "offline" };
  }
}

export function installMessage(result: Result, en: boolean) {
  switch (result.status) {
    case "mixed": return en ? "Choose a collection for one platform" : "Выбери коллекцию для одной платформы";
    case "cancelled": return en ? "Installation cancelled" : "Установка отменена";
    case "pending": return en ? "A request is already pending. Check Telegram." : "Запрос уже отправлен. Проверь Telegram.";
    case "timeout": return en ? "Check the result in your userbot" : "Проверь результат установки в юзерботе";
    case "offline": return en ? "Connection lost. Check Telegram." : "Связь прервалась. Проверь Telegram.";
    case "limited": return en ? "Try again in a few seconds" : "Повтори через несколько секунд";
    case "unconfigured": return en ? "Installation is unavailable on the server" : "На сервере не настроена установка";
    case "banned": return result.reason || (en ? "Access restricted" : "Доступ ограничен");
    default: return result.reason || (en ? "Installation failed" : "Не удалось установить модуль");
  }
}
