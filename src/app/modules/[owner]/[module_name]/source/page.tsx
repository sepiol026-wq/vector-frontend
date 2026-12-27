import { Suspense } from "react";
import { ModuleSourceContent } from "./ModuleSourceContent";
import { ModuleSourceSkeleton } from "./ModuleSourceSkeleton";
import { OFFICIAL_BADGE_CSS } from "@/components/OfficialBadge";

export const runtime = "nodejs";

type PageProps = {
  params: Promise<{ owner: string; module_name: string }>;
  searchParams?: Promise<{ rev?: string; diff?: string; lang?: string }>;
};

export { generateMetadata } from "./metadata";

export default function ModuleSourcePage(props: PageProps) {
  return (
    <main className="source-shell module-shell">
      <style>{pagecss}</style>
      <Suspense fallback={<ModuleSourceSkeleton />}>
        <ModuleSourceContent params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const pagecss = `
  .security-panel { display: grid; gap: 14px; }
  .security-result { display: grid; gap: 12px; }
  .security-badge { display: grid; gap: 4px; padding: 14px; border-radius: 18px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.03); }
  .security-badge span, .security-badge em, .security-quota { color: #94a3b8; font-size: 12px; font-style: normal; text-transform: uppercase; letter-spacing: .1em; }
  .security-badge strong { font-size: 22px; }
  .security-badge.safe strong { color: #86efac; }
  .security-badge.suspicious strong { color: #fde68a; }
  .security-badge.unsafe strong { color: #fda4af; }
  .security-check-button { cursor: pointer; border: 1px solid #2b2b2b; border-radius: 999px; color: #d4d4d4; background: #111; padding: 11px 15px; transition: .2s ease; font: inherit; font-size: 14px; }
  .security-check-button:hover:not(:disabled) { transform: translateY(-1px); border-color: #3a3a3a; background: #171717; color: #fff; }
  .security-check-button:disabled { cursor: not-allowed; opacity: .56; }
  .security-result p { margin: 0; color: #d4d4d4; line-height: 1.5; }
  .security-result details { border: 1px solid rgba(255,255,255,.1); border-radius: 16px; padding: 12px; background: rgba(255,255,255,.02); }
  .security-result summary { cursor: pointer; color: #d1d5db; font-weight: 800; }
  .security-detail-body { display: grid; gap: 14px; margin-top: 14px; color: #d4d4d4; }
  .security-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .security-detail-grid div { min-width: 0; display: grid; gap: 5px; padding: 12px; border: 1px solid rgba(255,255,255,.05); border-radius: 14px; background: rgba(255,255,255,.04); }
  .security-detail-grid span, .security-detail-grid em, .security-detail-section small, .security-finding-list span, .security-detail-muted { color: #94a3b8; font-size: 12px; font-style: normal; }
  .security-detail-grid span { text-transform: uppercase; letter-spacing: .08em; }
  .security-detail-grid strong { color: #f8fbff; overflow-wrap: anywhere; }
  .security-detail-grid.compact { grid-template-columns: 1fr; }
  .security-detail-section { display: grid; gap: 10px; padding: 12px; border: 1px solid rgba(255,255,255,.09); border-radius: 14px; background: rgba(255,255,255,.02); }
  .security-detail-section.accent { border-color: rgba(148,163,184,.22); background: rgba(148,163,184,.08); }
  .security-detail-section h4 { margin: 0; color: #f8fbff; font-size: 13px; text-transform: uppercase; letter-spacing: .1em; }
  .security-detail-section p { margin: 0; color: #d4d4d4; line-height: 1.5; }
  .security-chip-list, .security-step-list, .security-finding-list { margin: 0; padding: 0; list-style: none; }
  .security-chip-list { display: grid; gap: 8px; }
  .security-chip-list li { display: grid; gap: 4px; padding: 10px; border-radius: 12px; background: rgba(255,255,255,.02); }
  .security-step-list { counter-reset: security-step; display: grid; gap: 8px; }
  .security-step-list li { counter-increment: security-step; position: relative; padding: 9px 10px 9px 40px; border-radius: 12px; background: rgba(255,255,255,.02); color: #d4d4d4; line-height: 1.45; }
  .security-step-list li::before { content: counter(security-step); position: absolute; left: 10px; top: 8px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 999px; color: #020617; background: #d1d5db; font-size: 12px; font-weight: 900; }
  .security-stat-list { display: flex; flex-wrap: wrap; gap: 8px; }
  .security-stat-list span { padding: 8px 10px; border-radius: 999px; color: #d4d4d4; background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.05); }
  .security-finding-list { display: grid; gap: 9px; }
  .security-finding-list li { display: grid; gap: 6px; padding: 10px; border-radius: 12px; background: rgba(255,255,255,.02); }
  .security-finding-list div { display: grid; gap: 3px; }
  .security-finding-list strong { color: #f8fbff; overflow-wrap: anywhere; }
  .security-error { color: #fda4af; font-style: normal; }
  .code-card { width: 100%; max-width: 1180px; margin: 0 auto 12px; border-radius: 16px; overflow: hidden; }
  .code-toolbar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 12px 14px; background: #0d0d0d; border-bottom: 1px solid #1f1f1f; }
  .code-window-controls { white-space: nowrap; }
  .window-dot { display: inline-block; width: 12px; height: 12px; border-radius: 999px; margin-right: 8px; }
  .red { background: #fb7185; } .yellow { background: #facc15; } .green { background: #34d399; }
  .code-title { color: #d4d4d4; font-size: 14px; overflow-wrap: anywhere; }
  .code-actions { display: inline-flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 10px; }
  .code-actions a { border: 1px solid #2b2b2b; border-radius: 10px; color: #e5e7eb; background: #111; padding: 9px 13px; font-size: 13px; font-weight: 700; text-decoration: none; transition: .15s ease; }
  .code-actions a:hover { transform: translateY(-1px); border-color: #3a3a3a; background: #171717; }
  .code-block { color: #e2e8f0; font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace; overflow: auto; max-height: 74vh; padding: 18px; font-size: 13px; line-height: 1.7; background: linear-gradient(180deg, rgba(0,0,0,.9), rgba(0,0,0,.7)); }
  .code-block code { font-family: inherit !important; }
  .comments-card { z-index: 1; width: 100%; max-width: 1180px; margin: 0 auto; border-radius: 16px; padding: 18px; }
  .comments-title { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
  .comments-title span { color: #a7f3d0; text-transform: uppercase; letter-spacing: .16em; font-size: 12px; font-weight: 900; }
  .comments-title h2 { margin: 8px 0 0; font-size: clamp(32px, 5vw, 58px); line-height: .92; letter-spacing: -.06em; }
  .comments-title b { display: grid; place-items: center; min-width: 48px; height: 48px; border-radius: 999px; background: rgba(255,255,255,.05); color: #d1d5db; font-size: 22px; }
  .comment-form { display: grid; gap: 10px; margin-bottom: 12px; border: 1px solid #242424; border-radius: 14px; padding: 12px; background: #0d0d0d; }
  .comment-form.compact { margin: 12px 0; border-radius: 18px; padding: 10px; }
  .comment-form textarea { min-height: 118px; resize: vertical; border: 0; outline: 0; border-radius: 18px; padding: 14px; color: #f8fbff; background: rgba(255,255,255,.04); font: inherit; line-height: 1.5; }
  .comment-form.compact textarea { min-height: 86px; }
  .comment-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .comment-actions.wide { justify-content: space-between; }
  .comment-actions button { cursor: pointer; border: 1px solid rgba(148,163,184,.28); border-radius: 999px; color: #d4d4d4; background: rgba(148,163,184,.12); padding: 9px 13px; transition: .2s ease; }
  .comment-actions button:hover:not(:disabled) { transform: translateY(-1px); border-color: rgba(255,255,255,.12); background: rgba(148,163,184,.2); }
  .comment-actions button:disabled { cursor: not-allowed; opacity: .55; }
  .comment-login { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 18px; padding: 16px; border-radius: 20px; color: #d4d4d4; background: rgba(148,163,184,.1); border: 1px solid rgba(255,255,255,.05); }
  .comment-login p { margin: 0; }
  .comment-login-button { cursor: pointer; border: 1px solid #2b2b2b; border-radius: 999px; color: #d4d4d4; background: #111; padding: 11px 15px; transition: .2s ease; font: inherit; font-size: 14px; }
  .comment-login-button:hover { transform: translateY(-1px); border-color: #3a3a3a; background: #171717; color: #fff; }
  .comment-error { display: block; margin: 8px 0 14px; color: #fda4af; font-style: normal; }
  .comment-list, .comment-replies { display: grid; gap: 12px; }
  .comment-replies { margin-top: 12px; padding-left: 18px; border-left: 1px solid rgba(148,163,184,.22); }
  .comment-card { border: 1px solid #242424; border-radius: 12px; padding: 14px; background: #101010; }
  .comment-head { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .comment-avatar { width: 44px; height: 44px; border-radius: 16px; display: grid; place-items: center; flex: 0 0 auto; background: linear-gradient(135deg, #2a2a2a, #1a1a1a); background-position: center; background-size: cover; font-weight: 900; }
  .comment-head strong { display: block; overflow-wrap: anywhere; }
  .comment-head small, .comment-actions small { color: #94a3b8; }
  .comment-card p { white-space: pre-wrap; overflow-wrap: anywhere; color: #e2e8f0; line-height: 1.58; margin: 0 0 12px; }
  .revision-grid { display: grid; gap: 10px; }
  .revision-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; border: 1px solid #27272a; border-radius: 12px; padding: 10px; background: #101010; }
  .revision-row.active { border-color: #52525b; background: #151515; }
  .revision-link { display: inline-flex; align-items: center; gap: 10px; color: #e5e7eb; text-decoration: none; }
  .revision-link code { padding: 6px 10px; border-radius: 8px; background: #18181b; border: 1px solid #2a2a2a; font-weight: 700; }
  .revision-link span { color: #a1a1aa; font-size: 13px; }
  .revision-link.active code { border-color: #4b5563; }
  .revision-actions { display: inline-flex; flex-wrap: wrap; gap: 8px; }
  .revision-actions a { border: 1px solid #2b2b2b; border-radius: 10px; color: #d4d4d8; background: #151515; padding: 7px 10px; font-size: 12px; text-decoration: none; }
  .revision-actions a:hover { border-color: #3f3f46; background: #1f1f23; }
  .github-diff-head { display: flex; gap: 12px; padding: 8px 14px; border-bottom: 1px solid #1f1f1f; background: #0f1115; color: #94a3b8; font-size: 12px; text-transform: uppercase; letter-spacing: .1em; justify-content: space-between; }
  .diff-head-left { color: #f87171; }
  .diff-head-right { color: #4ade80; }
  .diff-stats { font-size: 11px; font-weight: 700; }
  .diff-stat-add { color: #4ade80; }
  .diff-stat-remove { color: #f87171; }
  .github-diff { margin: 0; padding: 0; overflow: auto; max-height: 62vh; }
  .diff-line { display: grid; grid-template-columns: 52px 52px 18px 1fr; font-size: 13px; line-height: 1.6; border-bottom: 1px solid #151515; min-height: 22px; }
  .diff-gutter { display: block; text-align: right; padding: 0 6px; color: rgba(255,255,255,.25); user-select: none; }
  .diff-gutter-old { color: rgba(255,255,255,.2); }
  .diff-gutter-new { color: rgba(255,255,255,.2); }
  .diff-sign, .diff-text { display: block; white-space: pre-wrap; }
  .diff-sign { text-align: center; color: rgba(255,255,255,.3); }
  .diff-text { padding: 0 12px; overflow-wrap: anywhere; }
  .diff-line.add { background: rgba(22, 101, 52, .28); }
  .diff-line.add .diff-sign { background: rgba(22, 101, 52, .4); color: #4ade80; }
  .diff-line.add .diff-text { color: #bbf7d0; }
  .diff-line.add .diff-gutter { color: rgba(74,222,128,.5); }
  .diff-line.remove { background: rgba(127, 29, 29, .28); }
  .diff-line.remove .diff-sign { background: rgba(127, 29, 29, .4); color: #f87171; }
  .diff-line.remove .diff-text { color: #fecdd3; }
  .diff-line.remove .diff-gutter { color: rgba(248,113,113,.5); }
  .diff-line.same { background: #090b10; }
  .diff-char { color: inherit; border-radius: 2px; }
  .diff-line.add .diff-char { background: #216e39; }
  .diff-line.remove .diff-char { background: #9d2931; }
  .diff-eof { padding: 2px 12px; color: #9ca3af; font-size: 12px; white-space: pre-wrap; }
  .diff-skeleton { border: 1px solid #27272a; border-radius: 14px; padding: 16px; background: #090909; }
  .diff-skeleton-title { width: 38%; height: 16px; margin-bottom: 20px; }
  .diff-skeleton-row { display: grid; grid-template-columns: 30px 30px 1fr; gap: 12px; margin-top: 10px; }
  .diff-skeleton-row > *, .diff-skeleton-title { display: block; height: 12px; border-radius: 3px; background: linear-gradient(90deg, #171717 25%, #303030 50%, #171717 75%); background-size: 200% 100%; animation: diff-shimmer 1.5s ease-in-out infinite; }
  @keyframes diff-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  @media (prefers-reduced-motion: reduce) { .diff-skeleton-row > *, .diff-skeleton-title { animation: none; } }
  .diff-line.same .diff-sign { color: rgba(255,255,255,.1); }
  .diff-slot { margin-top: 14px; }
  .diff-note { margin: 12px 0 0; font-size: 13px; }
  .diff-block { margin-top: 4px; border: 1px solid #1f1f1f; border-radius: 14px; overflow: hidden; background: #090909; animation: diff-in .2s cubic-bezier(.2,.8,.2,1); }
  @keyframes diff-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .diff-block { animation: none; } }
  .diff-toolbar { border-bottom: 1px solid #1f1f1f; }
  .diff-toolbar .code-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .diff-hunk { padding: 4px 12px; background: #101418; color: #7dd3fc; font-size: 12px; border-bottom: 1px solid #151515; white-space: pre; }
  .github-diff { -webkit-overflow-scrolling: touch; }
  @media (max-width: 820px) { .diff-line { grid-template-columns: 38px 38px 16px 1fr; font-size: 12px; } .diff-gutter { padding: 0 4px; } .diff-text { padding: 0 8px; } .diff-hunk { font-size: 11px; padding: 4px 8px; } .github-diff { max-height: 70vh; } }
  .module-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
  .tag-pill{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:500;line-height:1.5}
  .tag-c1{background:rgba(96,165,250,.15);color:#60a5fa}
  .tag-c2{background:rgba(167,139,250,.15);color:#a78bfa}
  .tag-c3{background:rgba(52,211,153,.15);color:#34d399}
  .tag-c4{background:rgba(251,146,60,.15);color:#fb923c}
  .tag-c5{background:rgba(244,114,182,.15);color:#f472b6}
  .tag-c6{background:rgba(250,204,21,.15);color:#facc15}
  .tag-c7{background:rgba(148,163,184,.15);color:#94a3b8}
  ${OFFICIAL_BADGE_CSS}
  .official-badge .ob{margin-left:0}
`;
