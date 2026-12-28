"use client";

import { useMemo, useState, useEffect } from "react";
import {
  BracketsCurlyIcon, CaretRightIcon, MagnifyingGlassIcon, FileArchiveIcon,
  FileCodeIcon, FileCssIcon, FileHtmlIcon, FileJsIcon, FilePyIcon, FileSqlIcon,
  FileTextIcon, FileTsIcon, FolderOpenIcon, FolderIcon, GearIcon,
  LockSimpleIcon, PackageIcon, ShieldCheckIcon, TerminalWindowIcon,
} from "@phosphor-icons/react";
import CodeBlock from "@/components/CodeBlock";
import type { HotaruPackageView } from "@/lib/module-view";
import "./module-source.css";

type HotaruFile = HotaruPackageView["files"][number];

type TreeDir = {
  type: "dir";
  name: string;
  path: string;
  children: TreeNode[];
};

type TreeFile = {
  type: "file";
  name: string;
  path: string;
  file: HotaruFile;
};

type TreeNode = TreeDir | TreeFile;

function noun(n:number,forms:[string,string,string]){
  const category=new Intl.PluralRules("ru").select(n);
  return forms[category==="one"?0:category==="few"?1:2];
}

function buildTree(files: HotaruFile[]): TreeNode[] {
  const root: TreeDir = { type: "dir", name: "", path: "", children: [] };
  for (const file of files) {
    const parts = file.path.split("/");
    let current = root;
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index]!;
      const isFile = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join("/");
      if (isFile) {
        current.children.push({ type: "file", name: part, path, file });
      } else {
        let next = current.children.find((child): child is TreeDir => child.type === "dir" && child.name === part);
        if (!next) {
          next = { type: "dir", name: part, path, children: [] };
          current.children.push(next);
        }
        current = next;
      }
    }
  }
  const sort = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((left, right) => {
      if (left.type !== right.type) return left.type === "dir" ? -1 : 1;
      return left.name.localeCompare(right.name);
    });
    for (const node of nodes) if (node.type === "dir") sort(node.children);
    return nodes;
  };
  return sort(root.children);
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

function fileIcon(file: HotaruFile) {
  const path = file.path;
  if (file.binary) return <FileArchiveIcon size={15} />;
  if (path.endsWith(".py")) return <FilePyIcon size={15} />;
  if (path === "hotaru.toml") return <GearIcon size={15} />;
  if (path === "hotaru.lock") return <LockSimpleIcon size={15} />;
  if (path.endsWith(".json")) return <BracketsCurlyIcon size={15} />;
  if (path.endsWith(".md") || path.endsWith(".txt")) return <FileTextIcon size={15} />;
  if (path.endsWith(".css")) return <FileCssIcon size={15} />;
  if (path.endsWith(".html")) return <FileHtmlIcon size={15} />;
  if (path.endsWith(".js") || path.endsWith(".mjs") || path.endsWith(".cjs")) return <FileJsIcon size={15} />;
  if (path.endsWith(".ts") || path.endsWith(".tsx")) return <FileTsIcon size={15} />;
  if (path.endsWith(".sql")) return <FileSqlIcon size={15} />;
  if (path.endsWith(".sh")) return <TerminalWindowIcon size={15} />;
  return <FileCodeIcon size={15} />;
}

function isInside(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`);
}

function TreeBranch({
  nodes,
  selectedPath,
  onSelect,
  lang,
  depth = 0,
  activePath,
}: {
  nodes: TreeNode[];
  selectedPath: string;
  onSelect: (path: string) => void;
  lang: "ru" | "en";
  depth?: number;
  activePath: string;
}) {
  return (
    <ul className="hotaru-tree-list" role={depth === 0 ? "tree" : "group"}>
      {nodes.map((node) => {
        if (node.type === "file") {
          const active = node.path === selectedPath;
          return (
            <li key={node.path} role="none">
              <button
                type="button"
                role="treeitem"
                aria-selected={active}
                className={`hotaru-tree-file${active ? " is-active" : ""}`}
                onClick={() => onSelect(node.path)}
                title={node.path}
              >
                <span className="hotaru-tree-icon">{fileIcon(node.file)}</span>
                <span className="hotaru-tree-name">{node.name}</span>
                {node.file.binary ? <span className="hotaru-tree-badge">{lang === "ru" ? "bin" : "bin"}</span> : null}
              </button>
            </li>
          );
        }
        const containsActive = isInside(activePath, node.path);
        return (
          <li key={node.path} role="none">
            <details className="hotaru-folder" open={containsActive || depth === 0}>
              <summary className="hotaru-folder-summary">
                <CaretRightIcon size={12} className="hotaru-folder-caret" aria-hidden="true" />
                <FolderIcon size={15} className="hotaru-folder-icon" aria-hidden="true" />
                <span>{node.name}</span>
                <small>{node.children.length}</small>
              </summary>
              <TreeBranch
                nodes={node.children}
                selectedPath={selectedPath}
                onSelect={onSelect}
                lang={lang}
                depth={depth + 1}
                activePath={activePath}
              />
            </details>
          </li>
        );
      })}
    </ul>
  );
}

export function HotaruSourceBrowser({
  pkg,
  moduleName,lang,raw,download,jump,
}: {
  raw:string;download:string;jump?:{line:number;file?:string};
  pkg: HotaruPackageView;
  moduleName: string;
  lang: "ru" | "en";
}) {
  const initial = useMemo(() => {
    if (pkg.entrypoint_path && pkg.files.some((file) => file.path === pkg.entrypoint_path && !file.binary)) return pkg.entrypoint_path;
    const firstSource = pkg.files.find((file) => file.path.startsWith("src/") && file.path.endsWith(".py") && !file.binary);
    if (firstSource) return firstSource.path;
    return pkg.files.find((file) => file.path === "hotaru.toml")?.path ?? pkg.files[0]?.path ?? "";
  }, [pkg]);
  const [selectedPath, setSelectedPath] = useState(initial);
  const [filter,setFilter]=useState(""),[expanded,setExpanded]=useState(false);
  const tree=useMemo(()=>buildTree(pkg.files.filter(f=>f.path.toLowerCase().includes(filter.toLowerCase().trim()))),[filter,pkg.files]);
  const selected = pkg.files.find((file) => file.path === selectedPath) ?? pkg.files[0] ?? null;
  const en = lang === "en";

  useEffect(()=>{
    const file=jump?.file||new URLSearchParams(location.search).get("file");
    if(file&&pkg.files.some(entry=>entry.path===file))setSelectedPath(file);
  },[jump,pkg]);
  const select=(path:string)=>{
    const url=new URL(location.href);
    url.searchParams.set("file",path);url.hash="module-code";
    history.replaceState(history.state,"",url);
    setSelectedPath(path);setExpanded(false);
  };

  if (!selected) return null;

  return (
    <div className="hotaru-browser">
      <div className="hotaru-browser-head">
        <div className="hotaru-browser-summary">
          <span className="hotaru-chip hotaru-chip-accent"><PackageIcon size={14} weight="duotone" />Hotaru SDK · .hmod</span>
          {pkg.sdk ? <span className="hotaru-chip"><ShieldCheckIcon size={13} />SDK {pkg.sdk}</span> : null}
          {pkg.python ? <span className="hotaru-chip">Python {pkg.python}</span> : null}
          <span className="hotaru-chip">{pkg.file_count} {en ? "files" : noun(pkg.file_count,["файл","файла","файлов"])}</span>
          <span className="hotaru-chip">{pkg.code_files} {en ? "sources" : noun(pkg.code_files,["исходник","исходника","исходников"])} · {pkg.code_lines} {en ? "lines" : noun(pkg.code_lines,["строка","строки","строк"])}</span>
          <span className="hotaru-chip hotaru-chip-mono" title={`SHA-256: ${pkg.sha256}`}>sha256 {pkg.sha256.slice(0, 12)}…</span>
        </div>
        {(pkg.permissions.length > 0 || pkg.dependencies.length > 0 || pkg.entrypoint) ? (
          <div className="hotaru-browser-meta">
            {pkg.entrypoint ? (
              <span className="hotaru-meta-item">
                <span className="hotaru-meta-label">entrypoint</span>
                <code>{pkg.entrypoint}</code>
              </span>
            ) : null}
            {pkg.permissions.length > 0 ? (
              <span className="hotaru-meta-item">
                <span className="hotaru-meta-label">{en ? "permissions" : "разрешения"}</span>
                <span className="hotaru-perm-list">
                  {pkg.permissions.map((permission) => <b key={permission}>{permission}</b>)}
                </span>
              </span>
            ) : null}
            {pkg.dependencies.length > 0 ? (
              <span className="hotaru-meta-item">
                <span className="hotaru-meta-label">{en ? "deps" : "зависимости"}</span>
                <span className="hotaru-dep-list">{pkg.dependencies.join(" · ")}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="hotaru-browser-grid">
        <button className="hotaru-toggle" onClick={()=>setExpanded(x=>!x)} aria-expanded={expanded}>
          <FolderOpenIcon size={20}/><span>{selected.path}</span><CaretRightIcon size={16}/></button>
        <aside className="hotaru-tree" data-open={expanded} aria-label={en ? "Package files" : "Файлы пакета"}>
          <div className="hotaru-tree-title">
            <PackageIcon size={14} />
            <span>{en ? "Package files" : "Файлы пакета"}</span>
          </div>
          <label className="file-filter"><MagnifyingGlassIcon size={15}/><input type="search" value={filter} onChange={e=>setFilter(e.target.value)}
            aria-label={en?"Find a file":"Найти файл"} placeholder={en?"Find a file":"Найти файл"}/></label>
          {!tree.length&&<p className="hotaru-note">{en?"File not found":"Файл не найден"}</p>}
          <TreeBranch
            nodes={tree}
            selectedPath={selected.path}
            onSelect={select}
            lang={lang}
            activePath={selected.path}
          />
        </aside>

        <section className="hotaru-viewer" aria-live="polite">
          <div className="hotaru-viewer-head">
            <div className="hotaru-file-title">
              <span className="hotaru-file-icon">{fileIcon(selected)}</span>
              <div>
                <strong title={selected.path}>{selected.path}</strong>
                <small>{formatBytes(selected.size)} · {selected.language}</small>
              </div>
            </div>
          </div>
          {selected.content !== null ? (
            <>
              {selected.truncated ? (
                <div className="hotaru-truncated">
                  {en ? "This file is too large for the web view — download the .hmod to inspect it fully." : "Файл слишком большой для веб-просмотра — скачайте .hmod, чтобы увидеть его целиком."}
                </div>
              ) : null}
              <CodeBlock
                key={selected.path} file={selected.path} bundle={moduleName+".hmod"} lang={lang}
                raw={raw} download={download} jump={jump}
                code={selected.content}
                language={selected.language === "python" ? "python" : selected.language}
                label={`${en ? "Hotaru package file" : "Файл Hotaru-пакета"} ${selected.path} (${moduleName})`}
              />
            </>
          ) : (
            <div className="hotaru-binary">
              <span className="hotaru-binary-icon"><FileArchiveIcon size={34} weight="duotone" /></span>
              <strong>{en ? "Binary asset" : "Бинарный файл"}</strong>
              <p>
                {en
                  ? `${selected.path} (${formatBytes(selected.size)}) is packed inside the .hmod bundle and is not rendered as text.`
                  : `${selected.path} (${formatBytes(selected.size)}) упакован внутри .hmod и не отображается как текст.`}
              </p>
            </div>
          )}
        </section>
      </div>

      {pkg.truncated ? (
        <p className="hotaru-note">
          {en ? "Some large files were truncated in the preview. Download the .hmod for the complete package." : "Некоторые большие файлы обрезаны в превью. Скачайте .hmod, чтобы получить пакет целиком."}
        </p>
      ) : null}
    </div>
  );
}
