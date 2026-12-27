import type { ComponentProps } from "react";
import { revisionNumber } from "@/lib/diff";
import { backend } from "@/lib/backend";
import type { ModuleView } from "@/lib/module-view";
import Link from "next/link";

import { notFound } from "next/navigation";

import { ModuleComments } from "@/components/ModuleComments";
import { ModuleRatingPanel } from "@/components/ModuleRatingPanel";
import { ModuleSecurityPanel } from "@/components/ModuleSecurityPanel";
import { AddToCollectionButton } from "@/components/AddToCollectionButton";
import { InstallButton } from "@/components/InstallButton";
import CodeBlock from "@/components/CodeBlock";

import { coerceDate } from "@/lib/date";

import { safeDecodeRouteParam } from "@/lib/route-params";
import { ModuleBanner } from "@/components/ModuleBanner";
import { TagLink } from "@/components/TagLink";
import { OfficialBadge } from "@/components/OfficialBadge";
import { parseTags } from "@/lib/tags";
import { NavBar } from "@/components/NavBar";
import { ModuleSections, CommandCopy } from "@/components/ModuleSections";
import "@/components/module-detail.css";
import { TranslatableText } from "@/components/TranslatableText";
import { resolveLang } from "@/lib/lang";

import { ModuleDiff } from "@/components/ModuleDiff";

type PageProps = {
  params: Promise<{ owner: string; module_name: string }>;
  searchParams?: Promise<{ platform?: string; rev?: string; diff?: string; lang?: string }>;
};

type Command = { cmd: string; desc: string; desc_ru?: string; desc_ua?: string; desc_de?: string; desc_jp?: string; desc_leet?: string; desc_neofit?: string; desc_tiktok?: string; desc_uwu?: string; is_inline?: boolean; is_placeholder?: boolean };

const langdesckey: Record<string, string> = {
  ru: "desc_ru", ua: "desc_ua", de: "desc_de", jp: "desc_jp",
  leet: "desc_leet", neofit: "desc_neofit", tiktok: "desc_tiktok", uwu: "desc_uwu",
};

function localizedDesc(cmd: Command, lang: string): string {
  if (lang === "en" || !lang) return cmd.desc;
  const key = langdesckey[lang];
  if (key) {
    const v = (cmd as Record<string, unknown>)[key];
    if (typeof v === "string" && v) return v;
  }
  return cmd.desc;
}

function formatDate(value: Date | string | number | null | undefined, lang: "ru" | "en"): string {
  const date = coerceDate(value);
  if (!date) return lang === "en" ? "Unknown date" : "Дата неизвестна";
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(date);
}

export async function ModuleSourceContent({ params, searchParams }: PageProps) {
  const p = await params;
  const owner = safeDecodeRouteParam(p.owner);
  const decodedName = safeDecodeRouteParam(p.module_name);
  const query = (await searchParams) ?? {};
  const lang = await resolveLang(query.lang);
  const platform = query.platform ? "platform=" + encodeURIComponent(query.platform) : "";

  const { targetModule, user, revisions, ratingSummary, securityCheck, securityQuota, officialDeveloper, sourceToken } = await backend<ModuleView>(`/api/web/module-view/${encodeURIComponent(owner)}/${encodeURIComponent(decodedName)}?rev=${encodeURIComponent(query.rev ?? "")}&${platform}`);

  const activeRevisionNo = revisionNumber(query.rev);
  const activeRevision = revisions.find((r) => r.revision_no === activeRevisionNo) ?? null;
  if (query.rev !== undefined && !activeRevision) notFound();
  const displayedCode = activeRevision?.raw_code ?? targetModule.raw_code;
  const displayedUpdatedAt = activeRevision?.created_at ?? targetModule.updated_at;

  const diffRevisionNo = revisionNumber(query.diff);
  const diffRevision = revisions.find((r) => r.revision_no === diffRevisionNo) ?? null;
  if (query.diff !== undefined && !diffRevision) notFound();
  const diffQuery = new URLSearchParams({ base: String(diffRevision?.revision_no) });
  if (activeRevision) diffQuery.set("head", String(activeRevision.revision_no));
  if (query.platform) diffQuery.set("platform",query.platform);
  const initialDiff = diffRevision
    ? await backend<ComponentProps<typeof ModuleDiff>["initialDiff"]>(`/api/modules/${encodeURIComponent(owner)}/${encodeURIComponent(decodedName)}/diff?${diffQuery}`)
    : null;

  const commands = targetModule.commands;
  const dependencies = targetModule.dependencies;
  const lineCount = displayedCode.split("\n").length;
  const codeSize = new Intl.NumberFormat("ru-RU").format(
    activeRevision?.raw_code_size ?? targetModule.raw_code_size ?? Buffer.byteLength(displayedCode, "utf8"));
  const revQuery = "?" + [platform,activeRevision ? `rev=${activeRevision.revision_no}` : ""].filter(Boolean).join("&");
  const rawUrl = `/api/modules/${encodeURIComponent(owner)}/${encodeURIComponent(targetModule.name)}/source/${sourceToken}/raw${revQuery}`;
  const downloadUrl = `/api/modules/${encodeURIComponent(owner)}/${encodeURIComponent(targetModule.name)}/source/${sourceToken}/download${revQuery}`;
  const kind=targetModule.platform==="hotaru"?"hotaru":"heroku";
  const extension=kind==="hotaru"?".hmod":".py";
  const dlCommand = (kind==="hotaru"?"ld ":"dlm ")+"https://www.0xvector.lol/api/modules/"+encodeURIComponent(owner)+"/"+encodeURIComponent(targetModule.name)+"/source/raw?platform="+kind;

  const navUser = user ? { display_name: user.display_name, username: user.username, photo_url: user.photo_url } : null;

  return (
    <>
      <NavBar backHref="/" user={navUser} tabs={[
        { label: lang === "en" ? "Catalog" : "Каталог", href: "/" },
        { label: lang === "en" ? "Collections" : "Коллекции", href: "/?tab=collections" },
        { label: lang === "en" ? "Stats" : "Статистика", href: "/?tab=stats" },
      ]} lang={lang} />

      <div className="module-detail">
        <section className="detail-header">
          <div className="detail-cover"><ModuleBanner src={targetModule.banner} alt={targetModule.name} context={targetModule.description} priority className="module-banner-hero" /></div>
          <div className="detail-summary">
            <div className="detail-heading"><h1>{targetModule.name}</h1><span>{kind==="hotaru"?"Hotaru":"Heroku"} · v{targetModule.version}</span></div>
            <div className="detail-byline">
              <Link href={`/developers/${encodeURIComponent(targetModule.source_owner || owner)}`}>{targetModule.developer}{officialDeveloper && <OfficialBadge size={15} />}</Link>
              <span>·</span><time>{formatDate(displayedUpdatedAt,lang)}</time>
            </div>
            <TranslatableText text={targetModule.description || (lang === "en" ? "Description is not added yet." : "Описание пока не добавлено.")} lang={lang} className="description" />
            <div className="detail-actions" id="module-install"><InstallButton owner={owner} moduleName={targetModule.name} platform={kind} dlCommand={dlCommand} lang={lang} /><AddToCollectionButton moduleName={targetModule.name} platform={kind} owner={owner} lang={lang} /></div>
            <div className="detail-feedback"><ModuleRatingPanel moduleName={targetModule.name} platform={kind} owner={owner} initial={ratingSummary} lang={lang} /><a href={downloadUrl} download data-filename={targetModule.name+extension}><svg aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>{lang==="ru"?"Скачать ":"Download "}{extension}</a></div>
          </div>
        </section>
        <ModuleSections lang={lang} initial={diffRevision ? 2 : activeRevision ? 1 : 0}>
          <div className="detail-overview">
            <section className="detail-commands">
              <h2>{lang==="ru"?"Команды":"Commands"} <span>{commands.length}</span></h2>
              {commands.length ? commands.map((c,i)=>{
                const cmd=c.is_placeholder?`{${c.cmd}}`:c.is_inline?`@bot ${c.cmd}`:`.${c.cmd}`;
                return <div key={i} className="detail-command"><code>{cmd}</code><span><TranslatableText text={localizedDesc(c,lang)||(lang==="ru"?"Без описания":"No description")} lang={lang}/></span><CommandCopy lang={lang} value={cmd}/></div>
              }):<p className="muted">{lang==="ru"?"Команды не указаны":"No commands listed"}</p>}
            </section>
            <aside className="detail-about">
              <h2>{lang==="ru"?"О модуле":"About"}</h2>
              <dl>
                {targetModule.class_name && <div><dt>{lang==="ru"?"Класс":"Class"}</dt><dd>{targetModule.class_name}</dd></div>}
                <div><dt>{lang==="ru"?"Строк кода":"Lines of code"}</dt><dd>{lineCount}</dd></div>
                <div><dt>{lang==="ru"?"Зависимости":"Dependencies"}</dt><dd>{dependencies.length?dependencies.join(", "):lang==="ru"?"Нет":"None"}</dd></div>
                {targetModule.tags && <div><dt>{lang==="ru"?"Теги":"Tags"}</dt><dd>{parseTags(targetModule.tags).map((t,i)=><TagLink key={t} tag={t} index={i}/>)}</dd></div>}
              </dl>
            </aside>
            <div className="detail-scan"><ModuleSecurityPanel owner={owner} moduleName={targetModule.name} platform={kind} initialCheck={securityCheck} initialQuota={securityQuota} canCheck={Boolean(user)} lang={lang} /></div>
          </div>
          <div className="code-card"><div className="code-toolbar">
          <div className="code-title">{lang === "en" ? "Source code" : "Исходный код"} · {codeSize} {lang === "en" ? "B" : "Б"}</div>
          <div className="code-actions"><a href={rawUrl} rel="nofollow" target="_blank">{lang==="ru"?"Открыть":"Raw"}</a><a href={downloadUrl} download data-filename={targetModule.name+extension} rel="nofollow">{lang === "en" ? "Download" : "Скачать"}</a></div>
        </div>
        <CodeBlock code={displayedCode} language="python" label={`${lang === "en" ? "Module source code" : "Исходный код модуля"} ${targetModule.name}`} /></div>
          <section className="detail-history"><h2>{lang==="ru"?"История версий":"Version history"}</h2><ModuleDiff
          owner={owner}
          name={targetModule.name}
          lang={lang}
          revisions={revisions.map((rev) => ({ id: rev.id, revision_no: rev.revision_no, source_hash: rev.source_hash, created_at_label: formatDate(rev.created_at, lang) }))}
          currentHash={targetModule.source_hash}
          currentDate={formatDate(targetModule.updated_at, lang)}
          viewedRevision={activeRevision?.revision_no ?? null}
          initialDiff={initialDiff}
        /></section>
          <div><ModuleComments owner={owner} moduleName={targetModule.name} platform={kind} canPost={Boolean(user)} lang={lang} /></div>
        </ModuleSections>
      </div>
    </>
  );
}
