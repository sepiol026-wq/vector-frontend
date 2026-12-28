"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CopyIcon, DownloadSimpleIcon, TelegramLogoIcon, XIcon } from "@phosphor-icons/react";
import { ModalPresence } from "@/components/ModalPresence";
import { AuthRequiredModal } from "@/components/AuthRequiredModal";
import { json } from "@/lib/catalog";
import { createRipple } from "@/lib/ripple";
import { installMessage, requestInstall, type InstallTarget } from "@/lib/install-request";

type Props = { slug: string; total: number; modules: InstallTarget[]; lang: string };

export function InstallAllButton({ modules, lang, slug, total }: Props) {
  const en = lang === "en";
  const [progress, setProgress] = useState("");
  const [summary, setSummary] = useState("");
  const [help, setHelp] = useState<InstallTarget | null>(null);
  const [login, setLogin] = useState(false);
  const [bot, setBot] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!help) return;
    const controller = new AbortController();
    json<{ username: string }>("/api/tg-bot", { signal: controller.signal })
      .then(({ username }) => { if (!controller.signal.aborted) setBot(username); })
      .catch(() => {});
    return () => controller.abort();
  }, [help]);

  if (!modules.length) return null;
  const batch = modules.some(item => item.platform === "hotaru");
  const count = batch ? total : modules.length;
  const targets = batch ? [{ developer: "collection", name: slug, platform: "hotaru", slug }] : modules;
  const title = en ? "Install all" : "Установить всё";
  const command = help?.platform === "hotaru"
    ? ".ld https://raw.githubusercontent.com/sepiol026-wq/GoyModules/main/vector.hmod"
    : "dlm https://www.0xvector.lol/modules/sepiol026-wq/Vector/source";

  async function installAll() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setSummary("");
    let installed = 0;
    let failed = 0;
    let stopped = "";
    for (const [index, item] of targets.entries()) {
      const step = batch ? String(total) : (index + 1) + "/" + modules.length;
      setProgress((en ? "Installing " : "Установка ") + step);
      const result = await requestInstall(item, signal, () => {
        setProgress((en ? "Check Hotaru · " : "Проверь Hotaru · ") + step);
      });
      if (signal.aborted) return;
      if (result.status === "ok") {
        installed += batch ? count : 1;
        continue;
      }
      if (result.status === "error") {
        if (batch) { stopped = installMessage(result, en); break; }
        failed++;
        toast.error(item.name + " · " + installMessage(result, en));
        continue;
      }
      if (result.status === "login") setLogin(true);
      else if (result.status === "unreachable") setHelp(item);
      else stopped = installMessage(result, en);
      break;
    }
    active.current = null;
    setProgress("");
    const message = batch && !installed ? stopped : [
      (en ? "Installed " : "Установлено ") + installed + "/" + count,
      failed ? (en ? "Failed " : "Ошибок ") + failed : "",
      stopped,
    ].filter(Boolean).join(" · ");
    setSummary(message);
    if (installed === count) toast.success(message);
    else if (stopped) toast(stopped);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      toast.success(en ? "Copied" : "Скопировано");
    } catch {
      toast.error(en ? "Copy failed" : "Не удалось скопировать");
    }
  }

  return (
    <div>
      <button type="button" onClick={installAll} onMouseDown={createRipple}
        className="v-action primary" disabled={!!progress} aria-busy={!!progress}>
        <DownloadSimpleIcon size={16} weight="bold" />
        <span aria-live="polite">{progress || title + " (" + count + ")"}</span>
      </button>
      {summary && <p role="status">{summary}</p>}
      <ModalPresence open={!!help} onClose={() => setHelp(null)} label={title}>
        <section className="v-sheet install-help">
          <header>
            <h2>{help?.name}</h2>
            <button type="button" className="v-icon" aria-label={en ? "Close" : "Закрыть"} onClick={() => setHelp(null)}><XIcon size={19}/></button>
          </header>
          <p>{en ? "Your userbot didn’t respond. Start the Vector bot and check that the Vector module is installed."
            : "Юзербот не ответил. Запусти бота Vector и проверь, установлен ли модуль Vector."}</p>
          <code>{command}</code>
          <button type="button" className="v-action primary" onClick={copy}><CopyIcon size={19}/>{en ? "Copy command" : "Скопировать команду"}</button>
          {bot && <a href={"https://t.me/" + bot} target="_blank" rel="noreferrer" className="v-action ghost"><TelegramLogoIcon size={19}/>{en ? "Open bot" : "Открыть бота"}</a>}
        </section>
      </ModalPresence>
      {login && <AuthRequiredModal title={title} description={en ? "Sign in with Telegram to install." : "Войди через Telegram для установки."}
        lang={en ? "en" : "ru"} onClose={() => setLogin(false)} />}
    </div>
  );
}
