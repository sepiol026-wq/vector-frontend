"use client";
import type {CoverUpload} from "@/lib/catalog";
import {CollectionCover,CollectionHeroImage,coverUrl,saveCollection} from "@/components/CollectionCover";
import { useCallback, useEffect, useRef, useState } from "react";
import { ModalPresence } from "@/components/ModalPresence";
import { PrivacySelect } from "@/components/PrivacySelect";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { UserAvatar } from "@/components/UserAvatar";
import { OfficialBadge } from "@/components/OfficialBadge";
import { ModuleBanner } from "@/components/ModuleBanner";
import { TagLink } from "@/components/TagLink";
import { parseTags } from "@/lib/tags";
import { InstallAllButton } from "@/components/InstallAllButton";
import { SkeletonBar } from "@/components/Skeleton";
import { createRipple } from "@/lib/ripple";
import Sortable from "sortablejs";
import { toast } from "sonner";
import {undoNotice} from "@/components/UndoToast";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, DownloadSimpleIcon, FolderSimpleIcon, GlobeIcon, LinkIcon, LockSimpleIcon, PlusIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";

type ModuleEntry = {
  module: {
    id: string;
    name: string;
    class_name: string;
    developer: string;
    source_owner?: string;
    platform: string;
    description: string;
    banner: string | null;
    version: string;
    source_url?: string;
    tags?: string | null;
  } | null;
};

type CollectionMeta = {
  is_owner?:boolean;banner?:{version:string;animated:boolean}|null;
  id: string;
  slug: string;
  name: string;
  description: string;
  privacy: "public" | "unlisted" | "private";
  show_author: boolean;
  created_at: string;
  updated_at: string;
  owner_id: string;
  owner: { telegram_id: string; display_name?: string; photo_url?: string | null; username?: string | null; is_official_developer?: boolean };
  _count: { modules: number };
};

type NavUser = {
  avatar_key?:string;
  display_name: string;
  username: string | null;
  photo_url: string | null;
};

type Props = {
  viewer:NavUser|null;
  initialMeta: CollectionMeta;
  initialLang?: "ru" | "en";
  initialModules?: ModuleEntry[];
  initialTotal?: number;
  initialHasMore?: boolean;
};

function readLang(): "ru" | "en" {
  if (typeof window === "undefined") return "ru";
  const cookieLang = document.cookie
    .split("; ")
    .find((row) => row.startsWith("vector_lang="))
    ?.split("=")[1];
  return cookieLang === "en" ? "en" : "ru";
}

const modulesperpage = 500;

export function CollectionDetailContent({
  viewer,
  initialMeta,
  initialLang,
  initialModules,
  initialTotal,
  initialHasMore,
}: Props) {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const [lang, setLang] = useState<"ru" | "en">(initialLang ?? readLang);

  useEffect(() => {
    const syncLang = () => setLang(readLang());
    syncLang();
    window.addEventListener("vector-lang-change", syncLang as EventListener);
    return () => window.removeEventListener("vector-lang-change", syncLang as EventListener);
  }, []);

  const [meta, setMeta] = useState<CollectionMeta>(initialMeta);
  useEffect(() => { setMeta(initialMeta); }, [initialMeta]);
  const [modules, setModules] = useState<ModuleEntry[]>(initialModules ?? []);
  const [modulesTotal, setModulesTotal] = useState(initialTotal ?? meta._count.modules);
  const [modulesPage, setModulesPage] = useState(initialModules ? 1 : 0);
  const [hasMore, setHasMore] = useState(initialHasMore ?? meta._count.modules > 0);
  const [loadingModules, setLoadingModules] = useState(initialModules === undefined);

  const [notFound, setNotFound] = useState(false);
  const [modulesError, setModulesError] = useState(false);
  const [upload,setUpload]=useState<CoverUpload|null>();
  const [reading,setReading]=useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingModule, setRemovingModule] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [reordering, setReordering] = useState(false);

  const [showAddModules, setShowAddModules] = useState(false);
  const [moduleSearch, setModuleSearch] = useState("");
  const [searchResults, setSearchResults] = useState<
    { platform:string;source_owner:string;name: string; class_name: string; developer: string; version: string; description: string }[]
  >([]);
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set());
  const [searchingModules, setSearchingModules] = useState(false);
  const [addingModules, setAddingModules] = useState(false);

  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrivacy, setEditPrivacy] = useState<"public" | "unlisted" | "private">("public");
  const [editShowAuthor, setEditShowAuthor] = useState(true);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadModulesPage = useCallback(
    async (page: number, append = false, silent = false) => {
      if (!silent) setLoadingModules(true);
      setModulesError(false);
      try {
        const r = await fetch(
          `/api/collections/${encodeURIComponent(slug)}/modules?page=${page}&limit=${modulesperpage}`,
          { cache: "no-cache" },
        );
        if (r.status === 404) {
          setNotFound(true);
          return;
        }
        if (!r.ok) {
          setModulesError(true);
          return;
        }
        const data = (await r.json()) as {
          ok: boolean;
          modules: ModuleEntry[];
          total: number;
          has_more: boolean;
        };
        setModules((prev) => (append ? [...prev, ...data.modules] : data.modules));
        setModulesTotal(data.total);
        setHasMore(data.has_more);
        setModulesPage(page);
      } catch {
        setModulesError(true);
      } finally {
        setLoadingModules(false);
      }
    },
    [slug],
  );

  useEffect(() => {
    setModules(initialModules ?? []);
    setModulesTotal(initialTotal ?? initialMeta._count.modules);
    setHasMore(initialHasMore ?? initialMeta._count.modules > 0);
    setModulesPage(initialModules ? 1 : 0);
    setLoadingModules(initialModules === undefined);
    if(initialModules===undefined)void loadModulesPage(1);
  }, [initialModules,initialTotal,initialHasMore,initialMeta,loadModulesPage]);

  const loadMore = useCallback(() => {
    loadModulesPage(modulesPage + 1, true);
  }, [modulesPage, loadModulesPage]);

  async function refreshModules() {
    const r = await fetch(
      `/api/collections/${encodeURIComponent(slug)}/modules?page=1&limit=${Math.max(modules.length, modulesperpage)}`,
      { cache: "no-cache" },
    );
    if (!r.ok) return;
    const data = (await r.json()) as {
      ok: boolean;
      modules: ModuleEntry[];
      total: number;
      has_more: boolean;
    };
    setModules(data.modules);
    setModulesTotal(data.total);
    setHasMore(data.has_more);
    setModulesPage(1);
  }

  useEffect(() => {
    if (!showAddModules || !moduleSearch.trim()) {
      setSearchResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingModules(true);
      try {
        const r = await fetch(
          `/api/search?q=${encodeURIComponent(moduleSearch.trim())}&limit=20&scope=all&view=card`,
          { cache: "no-cache", signal: ctrl.signal },
        );
        if (r.ok) {
          const data = (await r.json()) as {
            results: { platform:string;source_owner:string;name: string; class_name: string; developer: string; version: string; description: string }[];
          };
          setSearchResults(data.results.filter((m) => !modules.some((e) => e.module?.name === m.name && e.module?.platform===m.platform && e.module?.source_owner===m.source_owner)));
        }
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") toast.error(lang === "en" ? "Search failed" : "Ошибка поиска");
      } finally {
        if (!ctrl.signal.aborted) setSearchingModules(false);
      }
    }, 200);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [moduleSearch, showAddModules, lang, modules, slug]);

  async function handleAddModules() {
    if (selectedNames.size === 0) return;
    setAddingModules(true);
    let failed = 0;
    const names = Array.from(selectedNames);
    for (const name of names) {
      try {
        const r = await fetch(`/api/collections/${encodeURIComponent(slug)}/modules`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: name,
          cache: "no-cache",
        });
        if (!r.ok) failed++;
      } catch { failed++; }
    }
    const added = names.length - failed;
    if (failed > 0)
      toast.error(lang === "en" ? `Failed to add ${failed} module(s)` : `Не удалось добавить ${failed} модулей`);
    else
      toast.success(lang === "en" ? `Added ${added} module(s)` : `Добавлено ${added} модулей`);
    setAddingModules(false);
    setSelectedNames(new Set());
    setShowAddModules(false);
    await refreshModules();
  }

  const isOwner = !!meta.is_owner;

  function startEditing() {
    setUpload(undefined);
    setEditName(meta.name);
    setEditDesc(meta.description);
    setEditPrivacy(meta.privacy);
    setEditShowAuthor(meta.show_author);
    setEditing(true);
  }

  function cancelEditing() {
    if(saving)return;
    setUpload(undefined);setEditing(false);
  }

  async function saveEditing() {
    if(reading||saving)return;
    if (!editName.trim()) {
      toast.error(lang === "en" ? "Name is required" : "Название обязательно");
      return;
    }
    setSaving(true);
    try {
      const updated=await saveCollection({name:editName.trim(),description:editDesc.trim(),privacy:editPrivacy,show_author:editShowAuthor,upload},lang,slug);
      setMeta(previous => ({...previous,name:updated.name,description:updated.description,privacy:editPrivacy,show_author:editShowAuthor,banner:updated.banner,updated_at:updated.updated_at??previous.updated_at}));
      setUpload(undefined);
      window.dispatchEvent(new Event("vector-collections"));
      setEditing(false);
      toast.success(lang === "en" ? "Collection updated" : "Коллекция обновлена");
    } catch(error) {
      toast.error(error instanceof Error?error.message:lang === "en" ? "Failed to save" : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  }

  function openDeleteConfirm() { setDeleteError(""); setShowDeleteConfirm(true); }
  function closeDeleteConfirm() { if (!deleting) setShowDeleteConfirm(false); }

  async function handleDelete() {
    if (deleting) return;
    setDeleteError("");
    setDeleting(true);
    try {
      const r = await fetch(`/api/collections/${encodeURIComponent(slug)}`, { method: "DELETE", cache: "no-cache" });
      if (r.ok) {
        const {undo}=await r.json();
        undoNotice({lang,subject:meta.name,title:lang==="en"?"Collection deleted":"Коллекция удалена",undo:async()=>{
          const res=await fetch("/api/collections/restore",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({undo})});
          if(!res.ok)throw Error();
          window.dispatchEvent(new Event("vector-collections"));
          router.push("/collections/"+encodeURIComponent(slug));router.refresh();
        }});
        window.dispatchEvent(new Event("vector-collections"));
        setShowDeleteConfirm(false);
        router.push("/search?tab=collections&mine=1");
      } else {
        toast.error(lang === "en" ? "Failed to delete collection" : "Не удалось удалить коллекцию");
        setDeleteError(lang === "en" ? "Failed to delete collection" : "Не удалось удалить коллекцию");
      }
    } catch {
      toast.error(lang === "en" ? "Failed to delete collection" : "Не удалось удалить коллекцию");
      setDeleteError(lang === "en" ? "Failed to delete collection" : "Не удалось удалить коллекцию");
    } finally { setDeleting(false); }
  }

  async function handleRemoveModule(moduleName: string,platform:string,source_owner?:string) {
    setRemovingModule(moduleName);
    try {
      const r = await fetch(`/api/collections/${encodeURIComponent(slug)}/modules`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module_name: moduleName,platform,source_owner }),
        cache: "no-cache",
      });
      if (r.ok) {
        const {position}=await r.json();
        window.dispatchEvent(new Event("vector-collections"));
        undoNotice({lang,subject:moduleName+" · "+meta.name,title:lang==="en"?"Module removed":"Модуль убран",
          noticeId:["removed",slug,moduleName,source_owner,platform].join(":"),undo:async()=>{
            const response=await fetch("/api/collections/"+encodeURIComponent(slug)+"/modules",{
              method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({module_name:moduleName,platform,source_owner,position})
            });
            if(!response.ok&&response.status!==409)throw Error();
            window.dispatchEvent(new Event("vector-collections"));
            await refreshModules();
          }});
      } else {
        toast.error(lang === "en" ? "Failed to remove module" : "Не удалось убрать модуль");
      }
      await refreshModules();
    } catch {
      toast.error(lang === "en" ? "Failed to remove module" : "Не удалось убрать модуль");
    } finally {
      setRemovingModule(null);
    }
  }

  async function handleDownloadAll() {
    setDownloading(true);
    try {
      const r = await fetch(`/api/collections/${encodeURIComponent(slug)}/download`);
      if (!r.ok) {
        toast.error(lang === "en" ? "Download failed. Try again later." : "Ошибка скачивания. Попробуйте позже.");
        return;
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error(lang === "en" ? "Download failed. Try again later." : "Ошибка скачивания. Попробуйте позже.");
    } finally {
      setDownloading(false);
    }
  }

  const gridRef = useRef<HTMLDivElement>(null);
  const sortableRef = useRef<Sortable | null>(null);
  const modulesRef = useRef(modules);
  modulesRef.current = modules;

  const saveOrder = useCallback(async (ordered: ModuleEntry[]) => {
    setReordering(true);
    setModules(ordered);
    try {
      const response = await fetch(`/api/collections/${encodeURIComponent(slug)}/modules/reorder`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ordered_ids: ordered.map(entry => entry.module?.id).filter(Boolean) }),
        cache: "no-cache",
      });
      if (!response.ok) throw new Error("Reorder failed");
    } catch {
      await refreshModules();
      toast.error(lang === "en" ? "Failed to reorder modules" : "Не удалось изменить порядок");
    } finally { setReordering(false); }
  }, [slug, lang, refreshModules]);

  function moveModule(index: number, direction: number) {
    if (reordering || index + direction < 0 || index + direction >= modules.length) return;
    const ordered = [...modules];
    const current = ordered[index], target = ordered[index + direction];
    if (!current || !target) return;
    ordered[index] = target;
    ordered[index + direction] = current;
    void saveOrder(ordered);
  }

  useEffect(() => {
    if (!isOwner || !gridRef.current || reordering) return;
    const el = gridRef.current;
    sortableRef.current = Sortable.create(el, {
      animation: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180,
      easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
      draggable: ".module-card",
      delay: 300,
      delayOnTouchOnly: true,
      touchStartThreshold: 5,
      onEnd: async (evt) => {
        if (evt.oldIndex === undefined || evt.newIndex === undefined) return;
        const mods = [...modulesRef.current];
        const [moved] = mods.splice(evt.oldIndex, 1);
        if (!moved) return;
        mods.splice(evt.newIndex, 0, moved);
        await saveOrder(mods);
      },
    });
    return () => { sortableRef.current?.destroy(); sortableRef.current = null; };
  }, [isOwner, reordering, saveOrder]);

  if (notFound) {
    return (
      <section className="collection-missing-card glass-card">
        <strong>404</strong>
        <h1>{lang === "en" ? "Collection not found" : "Коллекция не найдена"}</h1>
        <p>{lang === "en" ? "This collection is private or no longer exists." : "Коллекция не найдена или приватна."}</p>
        <Link href="/?tab=collections">{lang === "en" ? "Back to collections" : "К коллекциям"}</Link>
      </section>
    );
  }

  const privacyLabel = (p: string) =>
    p === "public" ? (lang === "en" ? "Public" : "Публичная") :
    p === "unlisted" ? (lang === "en" ? "Unlisted" : "По ссылке") :
    lang === "en" ? "Private" : "Приватная";

  const PrivacyIcon = meta.privacy === "public" ? GlobeIcon : meta.privacy === "unlisted" ? LinkIcon : LockSimpleIcon;
  const openAddModules = () => {
    setShowAddModules(true);
    setSelectedNames(new Set());
    setModuleSearch("");
    setSearchResults([]);
  };

  return (
    <>
      <NavBar
        user={viewer}
        backHref="/?tab=collections"
        tabs={[
          { label: lang === "en" ? "Catalog" : "Каталог", href: "/" },
          { label: lang === "en" ? "Collections" : "Коллекции", href: "/?tab=collections" },
          { label: lang === "en" ? "Stats" : "Статистика", href: "/?tab=stats" },
        ]}
        lang={lang}
      />

      <div className="collection-page">
        <section className={editing ? "collection-hero hero-card collection-hero-edit" : "collection-hero hero-card"}>
          {!editing&&meta.banner&&<CollectionHeroImage slug={slug} banner={meta.banner}/>}
          <div className="collection-hero-main">
            <div className="collection-kicker">
              <FolderSimpleIcon size={16} weight="fill" />
              <span>{lang === "en" ? "Collection" : "Коллекция"}</span>
              {!editing ? (
                <span className={`collection-privacy-chip privacy-${meta.privacy}`}>
                  <PrivacyIcon size={11} weight="bold" />
                  {privacyLabel(meta.privacy)}
                </span>
              ) : null}
            </div>

            {editing ? (
              <div className="collection-edit-form">
                <CollectionCover lang={lang} current={meta.banner?coverUrl(slug,meta.banner.version):undefined} file={upload} onChange={setUpload} onReading={setReading} disabled={saving}/>
                <label className="collection-field">
                  <span>{lang === "en" ? "Name" : "Название"}</span>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={200} className="inline-input-name" autoFocus />
                </label>
                <label className="collection-field">
                  <span>{lang === "en" ? "Description" : "Описание"}</span>
                  <textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} maxLength={2000} rows={3} className="inline-input-desc" />
                </label>
                <div className="collection-edit-actions">
                  <button type="button" className="inline-btn-cancel" onClick={cancelEditing} onMouseDown={(e) => createRipple(e)}>{lang === "en" ? "Cancel" : "Отмена"}</button>
                  <button type="button" className="inline-btn-save" onClick={saveEditing} onMouseDown={(e) => createRipple(e)} disabled={saving||reading}>
                    {saving ? <SkeletonBar width={80} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : (lang === "en" ? "Save changes" : "Сохранить")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1>{meta.name}</h1>
                <p className="collection-description">{meta.description || (lang === "en" ? "No description" : "Без описания")}</p>
                {meta.show_author&&meta.owner ? (
                  <div className="collection-author">
                    <UserAvatar size={28} user={{ display_name: meta.owner.display_name ?? `tg:${meta.owner.telegram_id}`, photo_url: meta.owner.photo_url }} />
                    <span>{meta.owner.display_name ?? `tg:${meta.owner.telegram_id}`}</span>
                    {meta.owner.is_official_developer ? <OfficialBadge size={14} /> : null}
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="collection-hero-side">
            <div className="collection-stats">
              <div className="collection-stat">
                <span>{lang === "en" ? "Modules" : "Модулей"}</span>
                <strong>{modulesTotal}</strong>
              </div>
              {!editing ? (
                <div className="collection-stat">
                  <span>{lang === "en" ? "Privacy" : "Приватность"}</span>
                  <strong>{privacyLabel(meta.privacy)}</strong>
                </div>
              ) : null}
            </div>

            {editing ? (
              <div className="collection-edit-options">
                <label>
                  <span>{lang === "en" ? "Privacy" : "Приватность"}</span>
                  <PrivacySelect value={editPrivacy} onChange={setEditPrivacy} lang={lang} />
                </label>
                <label className="collection-check">
                  <input type="checkbox" role="switch" checked={editShowAuthor} onChange={(e) => setEditShowAuthor(e.target.checked)} />
                  <span>{lang === "en" ? "Show author" : "Показывать автора"}</span>
                </label>
              </div>
            ) : isOwner ? (
              <div className="collection-owner-actions">
                <button type="button" className="v-action ghost" onClick={startEditing} onMouseDown={(e) => createRipple(e)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M11.5 1.5l3 3L5 14H2v-3L11.5 1.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  {lang === "en" ? "Edit details" : "Редактировать"}
                </button>
                <button type="button" className="v-action primary" onClick={openAddModules} onMouseDown={(e) => createRipple(e)}>
                  <PlusIcon size={16} weight="bold" />
                  {lang === "en" ? "Add modules" : "Добавить модули"}
                </button>
              </div>
            ) : null}
          </div>

          {isOwner && !editing && modules.length>1 ? (
            <p className="collection-drag-hint">
              <WarningCircleIcon size={14} weight="fill" />
              {lang === "en" ? "Drag modules to reorder" : "Перетаскивай модули для сортировки"}
            </p>
          ) : null}
        </section>

        {editing ? (
          <section className="collection-danger glass-card">
            <div className="section-heading">
              <WarningCircleIcon size={15} weight="fill" />
              <span>{lang === "en" ? "Danger zone" : "Опасная зона"}</span>
            </div>
            <p>{lang === "en" ? "You can restore a deleted collection from the notification." : "После удаления коллекцию можно вернуть из уведомления."}</p>
            <button type="button" className="inline-btn-danger" onClick={openDeleteConfirm} onMouseDown={(e) => createRipple(e)} disabled={deleting}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 4h12M5 4V3a1 1 0 011-1h4a1 1 0 011 1v1M6 7v5M10 7v5M3 4l1 9a1 1 0 001 1h6a1 1 0 001-1l1-9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {deleting ? <SkeletonBar width={90} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : (lang === "en" ? "Delete collection" : "Удалить коллекцию")}
            </button>
          </section>
        ) : null}

        {modulesTotal > 0 ? (
          <section className="collection-actions">
            <h2>{lang === "en" ? "Modules" : "Модули"} <span>{modulesTotal}</span></h2>
            <div>
              <InstallAllButton slug={slug} total={modulesTotal} modules={modules.filter(m => m.module != null).map(m => ({ developer: m.module!.source_owner || m.module!.developer, name: m.module!.name, platform: m.module!.platform }))} lang={lang} />
              <button type="button" onClick={handleDownloadAll} onMouseDown={(e) => createRipple(e)} className="btn-dl-collection" disabled={downloading}>
                <DownloadSimpleIcon size={16} weight="bold" />
                {downloading ? <SkeletonBar width={90} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : `${lang === "en" ? "Download all" : "Скачать всё"} (${modulesTotal})`}
              </button>
            </div>
          </section>
        ) : null}

        <section className="collection-module-grid" ref={isOwner ? gridRef : undefined}>
          {loadingModules && modules.length === 0 && modulesTotal > 0 ? (
            Array.from({ length: Math.min(modulesTotal, 6) }, (_, i) => (
              <div key={i} className="collection-module-card module-card is-skeleton" aria-hidden="true">
                <div className="collection-skeleton collection-skeleton-banner" />
                <div className="collection-skeleton collection-skeleton-title" />
                <div className="collection-skeleton collection-skeleton-line" />
                <div className="collection-skeleton collection-skeleton-line short" />
                <div className="collection-skeleton collection-skeleton-meta" />
              </div>
            ))
          ) : modulesError && modules.length === 0 ? (
            <div className="collection-state glass-card" role="alert">
              <WarningCircleIcon size={30} weight="duotone" />
              <h2>{lang === "en" ? "Could not load modules" : "Не удалось загрузить модули"}</h2>
              <p>{lang === "en" ? "Check your connection and try again." : "Проверь соединение и попробуй снова."}</p>
              <button type="button" className="v-action primary" onClick={() => loadModulesPage(1)} disabled={loadingModules}>
                {lang === "en" ? "Try again" : "Попробовать снова"}
              </button>
            </div>
          ) : modules.length === 0 ? (
            <div className="collection-state glass-card collection-empty">
              <span className="folder-glyph" aria-hidden="true"><i /><i /></span>
              <h2>{lang === "en" ? "This collection is empty" : "Коллекция пуста"}</h2>
              <p>{lang === "en" ? "Add modules you like and keep them in one place." : "Добавь любимые модули и храни их в одном месте."}</p>
              {isOwner ? (
                <button type="button" className="v-action primary" onClick={openAddModules} onMouseDown={(e) => createRipple(e)}>
                  <PlusIcon size={16} weight="bold" />
                  {lang === "en" ? "Add modules" : "Добавить модули"}
                </button>
              ) : null}
            </div>
          ) : (
            modules.map((entry, index) => {
              if (!entry?.module) return null;
              const m = entry.module;
              const tags = parseTags(m.tags);
              return (
                <article key={m.id} className="collection-module-card module-card" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest("a,button")) createRipple(e); }}>
                  <Link className="collection-module-main module-card-main" href={m.source_url ?? `/modules/${encodeURIComponent(m.source_owner || "unknown")}/${encodeURIComponent(m.name)}/source`}>
                    <ModuleBanner alt={m.name} context={m.description} src={m.banner} className="module-banner-card" />
                    <div className="collection-module-copy">
                      <span className="module-head"><strong>{m.name}</strong><em>v{m.version}</em></span>
                      <span className="module-class">{m.class_name}</span>
                      <p>{m.description && m.description.length > 145 ? `${m.description.slice(0, 145).trim()}…` : m.description || (lang === "en" ? "Description is not added yet." : "Описание пока не добавлено.")}</p>
                      <span className="module-meta"><b>{m.developer}</b></span>
                    </div>
                  </Link>
                  {tags.length ? <span className="module-tags">{tags.map((tag, tagIndex) => <TagLink key={tag} tag={tag} index={tagIndex} onClick={(event) => event.stopPropagation()} />)}</span> : null}
                  {isOwner ? (
                    <span className="module-actions">
                      <button type="button" className="module-move-btn" aria-label={`${lang === "en" ? "Move up" : "Выше"}: ${m.name}`} disabled={reordering || index === 0} onClick={() => moveModule(index, -1)}><ArrowUpIcon size={16} weight="bold" /></button>
                      <button type="button" className="module-move-btn" aria-label={`${lang === "en" ? "Move down" : "Ниже"}: ${m.name}`} disabled={reordering || index === modules.length - 1} onClick={() => moveModule(index, 1)}><ArrowDownIcon size={16} weight="bold" /></button>
                      <button type="button" onClick={() => handleRemoveModule(m.name, m.platform, m.source_owner)} onMouseDown={(e) => createRipple(e)} disabled={removingModule === m.name} className="module-remove-btn">
                        {removingModule === m.name ? <SkeletonBar width={52} height={10} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : lang === "en" ? "Remove" : "Убрать"}
                      </button>
                    </span>
                  ) : null}
                  {isOwner ? (
                    <span className="module-drag-handle" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="5" cy="3" r="1.5" fill="currentColor"/><circle cx="11" cy="3" r="1.5" fill="currentColor"/><circle cx="5" cy="8" r="1.5" fill="currentColor"/><circle cx="11" cy="8" r="1.5" fill="currentColor"/><circle cx="5" cy="13" r="1.5" fill="currentColor"/><circle cx="11" cy="13" r="1.5" fill="currentColor"/></svg>
                    </span>
                  ) : null}
                </article>
              );
            })
          )}
        </section>

        {hasMore ? (
          <div className="load-more-wrap">
            <button type="button" className="load-more-btn" onClick={loadMore} onMouseDown={(e) => createRipple(e)} disabled={loadingModules}>
              {loadingModules ? <SkeletonBar width={120} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : (lang === "en" ? `Load more (${modulesTotal - modules.length} left)` : `Загрузить ещё (осталось ${modulesTotal - modules.length})`)}
            </button>
          </div>
        ) : null}
      </div>

      <ModalPresence open={showAddModules} onClose={() => setShowAddModules(false)} busy={addingModules} label={lang === "en" ? "Add modules to collection" : "Добавить модули в коллекцию"}>
        <div className="collection-modal collection-add-modal">
          <button className="modal-close" disabled={addingModules} onClick={() => setShowAddModules(false)} onMouseDown={(e) => createRipple(e)} aria-label={lang === "en" ? "Close" : "Закрыть"} type="button">×</button>
          <div className="collection-kicker"><FolderSimpleIcon size={15} weight="fill" /><span>{lang === "en" ? "Add modules to collection" : "Добавить модули в коллекцию"}</span></div>
          <h2>{meta.name}</h2>
          <label className={`collection-search${moduleSearch ? " active" : ""}${searchingModules ? " loading" : ""}`}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" /><path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <input aria-label={lang === "en" ? "Search modules, classes, developers…" : "Поиск по модулям, классам, разработчикам…"} disabled={addingModules} value={moduleSearch} onChange={(e) => { setModuleSearch(e.target.value); setSelectedNames(new Set()); }} placeholder={searchingModules ? "" : moduleSearch ? `${searchResults.length} ${lang === "en" ? "modules found" : "модулей найдено"}` : lang === "en" ? "Search modules, classes, developers…" : "Поиск по модулям, классам, разработчикам…"} autoFocus />
          </label>
          <div className="collection-pick-list">
            {moduleSearch.trim() && searchResults.length === 0 && !searchingModules ? (
              <p className="collection-pick-empty">{lang === "en" ? "Nothing found" : "Ничего не найдено"}</p>
            ) : searchResults.map((m) => {
              const code = JSON.stringify({ module_name: m.name, platform: m.platform, source_owner: m.source_owner });
              const sel = selectedNames.has(code);
              return (
                <div key={code} role="checkbox" tabIndex={addingModules ? -1 : 0} aria-checked={sel} aria-disabled={addingModules} aria-label={m.name} className={`collection-pick-row${sel ? " selected" : ""}`} onKeyDown={event => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => { if (addingModules) return; const next = new Set(selectedNames); sel ? next.delete(code) : next.add(code); setSelectedNames(next); }} onMouseDown={(e) => createRipple(e)}>
                  <div className="collection-pick-info"><strong>{m.name}</strong><small>{m.developer} · {m.platform} · {m.class_name} · v{m.version}</small></div>
                  <span className={`collection-pick-check${sel ? " on" : ""}`}>{sel ? <CheckIcon size={15} weight="bold" /> : <PlusIcon size={15} weight="bold" />}</span>
                </div>
              );
            })}
          </div>
          {selectedNames.size > 0 ? (
            <div className="collection-pick-actions">
              <span>{selectedNames.size} {lang === "en" ? "selected" : "выбрано"}</span>
              <button type="button" className="inline-btn-save" onClick={handleAddModules} onMouseDown={(e) => createRipple(e)} disabled={addingModules}>{addingModules ? <SkeletonBar width={90} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : (lang === "en" ? "Add selected" : "Добавить выбранные")}</button>
            </div>
          ) : null}
        </div>
      </ModalPresence>

      <ModalPresence open={showDeleteConfirm} onClose={closeDeleteConfirm} busy={deleting} label={lang === "en" ? "Delete collection?" : "Удалить коллекцию?"}>
        <div className="collection-modal collection-delete-modal">
          <button className="modal-close" disabled={deleting} onClick={closeDeleteConfirm} onMouseDown={(e) => createRipple(e)} aria-label={lang === "en" ? "Close" : "Закрыть"} type="button">×</button>
          <div className="collection-kicker"><WarningCircleIcon size={15} weight="fill" /><span>{lang === "en" ? "Danger zone" : "Опасная зона"}</span></div>
          <h2>{lang === "en" ? "Delete collection?" : "Удалить коллекцию?"}</h2>
          <p>{lang === "en" ? "You’ll have 15 seconds to restore this collection with its cover and modules." : "У тебя будет 15 секунд, чтобы вернуть коллекцию вместе с обложкой и модулями."}</p>
          <div className="vector-actions">
            <button type="button" className="inline-btn-cancel" disabled={deleting} onClick={closeDeleteConfirm} onMouseDown={(e) => createRipple(e)}>{lang === "en" ? "Cancel" : "Отмена"}</button>
            <button type="button" className="inline-btn-danger" onClick={handleDelete} onMouseDown={(e) => createRipple(e)} disabled={deleting}>{deleting ? <SkeletonBar width={70} height={12} radius={4} style={{ display: "inline-block", verticalAlign: "middle" }} /> : (lang === "en" ? "Delete" : "Удалить")}</button>
          </div>
          {deleteError ? <p role="alert" className="collection-error">{deleteError}</p> : null}
        </div>
      </ModalPresence>
    </>
  );
}
