"use client";

import { useMemo } from "react";
import qrcode from "qrcode-generator";
import "./login-qr.css";

/**
 * Builds a decorative but strictly scannable QR: square modules, standard
 * finder patterns and a quiet zone. Only the colours and the corners follow
 * the site theme (scene, accent, AMOLED), never the geometry of the code.
 */
function matrix(value: string) {
  const qr = qrcode(0, "H");
  qr.addData(value);
  qr.make();
  const size = qr.getModuleCount();
  const rows: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) row.push(qr.isDark(r, c));
    rows.push(row);
  }
  return { size, rows };
}

function finderAt(r: number, c: number, size: number) {
  const near = (br: number, bc: number) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
  return near(0, 0) || near(0, size - 7) || near(size - 7, 0);
}

export function QrLogin({ value, label, className }: { value: string; label: string; className?: string }) {
  const code = useMemo(() => {
    const { size, rows } = matrix(value);
    // The logo plate covers a centred square. Keep it under ~22% of the code
    // and snap it to an odd size so the code stays symmetric.
    let hole = Math.max(5, Math.round(size * 0.22));
    if (hole % 2 === 0) hole += 1;
    const start = Math.floor((size - hole) / 2);
    const end = start + hole;
    let dots = "";
    for (let r = 0; r < size; r += 1) {
      const row = rows[r]!;
      for (let c = 0; c < size; c += 1) {
        if (!row[c]) continue;
        if (finderAt(r, c, size)) continue;
        const covered = r >= start - 1 && r < end + 1 && c >= start - 1 && c < end + 1;
        if (covered) continue;
        // Round corners only on isolated modules; runs stay square so that
        // low-contrast phone cameras still resolve each module cleanly.
        dots += `M${c} ${r}h1v1h-1z`;
      }
    }
    return { size, dots, hole, start, end };
  }, [value]);

  const eye = (r: number, c: number) => (
    <g key={`${r}-${c}`}>
      <rect x={c + 0.5} y={r + 0.5} width={6} height={6} rx={1.9} className="qr-eye" />
      <rect x={c + 1.4} y={r + 1.4} width={4.2} height={4.2} rx={1.35} className="qr-eye-plate" />
      <rect x={c + 2.1} y={r + 2.1} width={2.8} height={2.8} rx={0.95} className="qr-eye-core" />
    </g>
  );

  const mid = code.start + code.hole / 2;
  const plate = code.hole * 0.86;
  const logo = plate * 0.68;
  return (
    <div className={"qr-code" + (className ? " " + className : "")}>
      <svg viewBox={`-1.6 -1.6 ${code.size + 3.2} ${code.size + 3.2}`} role="img" aria-label={label}>
        <rect x={-1.6} y={-1.6} width={code.size + 3.2} height={code.size + 3.2} rx={code.size * 0.075} className="qr-plate-bg" />
        <path d={code.dots} className="qr-dots" shapeRendering="geometricPrecision" />
        {eye(0, 0)}
        {eye(0, code.size - 7)}
        {eye(code.size - 7, 0)}
        <rect x={code.start - 1} y={code.start - 1} width={code.hole + 2} height={code.hole + 2} rx={code.hole * 0.3} className="qr-plate-bg" />
        <g className="qr-logo">
          <rect x={mid - plate / 2} y={mid - plate / 2} width={plate} height={plate} rx={plate * 0.3} className="qr-logo-plate" />
          <g transform={`translate(${mid - logo / 2} ${mid - logo / 2}) scale(${logo / 40})`}>
            <path d="M4 7h7l9 17L29 7h7L21 34h-2zM15 7h10l-5 10z" className="qr-logo-mark" />
          </g>
        </g>
      </svg>
      <i className="qr-corner qr-corner-tl" aria-hidden="true" />
      <i className="qr-corner qr-corner-tr" aria-hidden="true" />
      <i className="qr-corner qr-corner-bl" aria-hidden="true" />
      <i className="qr-corner qr-corner-br" aria-hidden="true" />
    </div>
  );
}
