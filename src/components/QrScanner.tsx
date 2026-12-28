"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraIcon, CheckCircleIcon, XIcon } from "@phosphor-icons/react";
import { ModalPresence } from "./ModalPresence";
import { haptic, telegram } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";
import "./login-qr.css";

export type ScanResult = { raw: string; code: string };

/** Accepts a full deep link, a raw hex code or just its visible tail. */
export function scanCode(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const start = url.searchParams.get("startapp") || url.searchParams.get("tgWebAppStartParam") || url.searchParams.get("start_param");
    if (start) {
      const web = start.match(/^web_([a-f0-9]{32})$/i);
      if (web) return web[1]!.toLowerCase();
    }
    const startLogin = (url.searchParams.get("start") || "").match(/^login_([a-f0-9]{32})$/i);
    if (startLogin) return startLogin[1]!.toLowerCase();
  } catch { /* not a URL */ }
  const direct = text.match(/\b([a-f0-9]{32})\b/i);
  if (direct) return direct[1]!.toLowerCase();
  const tail = text.match(/\b([a-f0-9]{6,31})\b/i);
  return tail ? tail[1]!.toLowerCase() : null;
}

type Decoder = (data: Uint8ClampedArray, width: number, height: number, options?: { inversionAttempts?: "dontInvert" | "onlyInvert" | "attemptBoth" | "invertFirst" }) => { data: string } | null;
let jsqrLoad: Promise<Decoder> | undefined;
function loadJsQr() {
  jsqrLoad ??= import("jsqr").then((mod) => (mod.default ?? mod) as unknown as Decoder);
  return jsqrLoad;
}

function lookupMessage(lang: Lang, raw: string) {
  return scanCode(raw);
}

export function QrScanner({ open, lang, onClose, onCode }: {
  open: boolean; lang: Lang; onClose: () => void; onCode: (code: string) => Promise<boolean>;
}) {
  const en = lang === "en";
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const [state, setState] = useState<"idle" | "starting" | "scanning" | "denied" | "busy" | "done" | "unknown">("idle");
  const [found, setFound] = useState("");
  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const accept = useCallback(async (raw: string) => {
    const code = lookupMessage(lang, raw);
    if (!code) { setState("unknown"); return; }
    setFound(code.slice(-6).toUpperCase());
    setState("busy");
    haptic("light");
    const ok = await onCode(code).catch(() => false);
    setState(ok ? "done" : "unknown");
    haptic(ok ? "success" : "error");
    if (ok) { stop(); window.setTimeout(onClose, 900); }
  }, [lang, onCode, onClose, stop]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setState("denied"); return; }
    setState("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      stream.current = media;
      if (!video.current) return;
      video.current.srcObject = media;
      await video.current.play().catch(() => {});
      setState("scanning");
      const detector = "BarcodeDetector" in window
        ? new (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector({ formats: ["qr_code"] })
        : null;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const jsqr = detector ? null : await loadJsQr();
      let last = 0;
      const tick = async (now: number) => {
        if (!stream.current) return;
        raf.current = requestAnimationFrame((t) => void tick(t));
        if (now - last < 120) return;
        last = now;
        const el = video.current;
        if (!el || el.readyState < 2 || !el.videoWidth) return;
        try {
          if (detector) {
            const hits = await detector.detect(el);
            if (hits[0]?.rawValue) { void accept(hits[0].rawValue); return; }
            return;
          }
          if (!context) return;
          const side = Math.min(el.videoWidth, el.videoHeight);
          const scale = Math.min(1, 720 / side);
          canvas.width = Math.round(el.videoWidth * scale);
          canvas.height = Math.round(el.videoHeight * scale);
          context.drawImage(el, 0, 0, canvas.width, canvas.height);
          const frame = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsqr?.(frame.data, frame.width, frame.height, { inversionAttempts: "attemptBoth" });
          if (result?.data) void accept(result.data);
        } catch { /* keep scanning on transient decoder errors */ }
      };
      raf.current = requestAnimationFrame((t) => void tick(t));
    } catch { setState("denied"); }
  }, [accept]);

  useEffect(() => {
    if (!open) { stop(); setState("idle"); setFound(""); return; }
    void start();
    return stop;
  }, [open, start, stop]);

  const title = en ? "Scan the QR code" : "Сканировать QR-код";
  return <ModalPresence open={open} onClose={onClose} label={title}>
    <section className="qr-scan">
      <button className="modal-close" aria-label={en ? "Close" : "Закрыть"} onClick={onClose}><XIcon size={20} /></button>
      <h2>{title}</h2>
      <p>{en ? "Point the camera at the code shown on the sign-in page." : "Наведи камеру на код со страницы входа."}</p>
      <div className="qr-scan-frame" data-state={state}>
        <video ref={video} playsInline muted aria-label={title} />
        <i className="qr-scan-line" aria-hidden="true" />
        {state === "done" && <span className="qr-scan-ok"><CheckCircleIcon size={52} weight="duotone" /></span>}
        {state === "starting" && <span className="qr-scan-note">{en ? "Starting camera…" : "Включаем камеру…"}</span>}
      </div>
      <p className="qr-state" data-state={state === "done" ? "approved" : state === "unknown" ? "expired" : undefined} role="status">
        {state === "denied" && (en ? "Camera is unavailable. Use the code instead." : "Камера недоступна. Введи код вручную.")}
        {state === "busy" && (en ? "Confirming…" : "Подтверждаем…")}
        {state === "done" && (en ? "Signed in" : "Вход подтверждён") + " · " + found}
        {state === "unknown" && (en ? "Not a Vector sign-in code" : "Это не код входа Vector")}
        {state === "scanning" && (en ? "Scanning" : "Ищем код")}
      </p>
      {(state === "denied") && <button className="v-action ghost qr-refresh" onClick={() => void start()}><CameraIcon size={19} />{en ? "Try camera again" : "Попробовать камеру ещё раз"}</button>}
    </section>
  </ModalPresence>;
}
