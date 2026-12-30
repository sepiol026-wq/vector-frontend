"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CameraSlashIcon } from "@phosphor-icons/react";
import type { Lang } from "@/lib/lang";

type Detector = { detect: (video: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type DetectorClass = new (options: { formats: string[] }) => Detector;
type Decoder = typeof import("jsqr").default;

// A camera can see arbitrary text. Only a complete Vector deep link may start a preview.
export function scanLink(value: string) {
  const match = /^https:\/\/t\.me\/([a-z0-9_]{3,32})\?startapp=web_([a-f0-9]{32})$/i.exec(value.trim());
  return match ? { bot: match[1]!.toLowerCase(), code: match[2]!.toLowerCase() } : null;
}

export function QrScanner({lang, onRead}: {lang: Lang; onRead: (value: string) => void}) {
  const en = lang === "en";
  const video = useRef<HTMLVideoElement>(null);
  const [state,setState] = useState<"opening"|"live"|"denied">("opening");
  const read = useEffectEvent(onRead);

  useEffect(() => {
    const element = video.current!;
    let media: MediaStream | undefined;
    let active = true;
    let timer: number | undefined;
    const stop = () => {
      active = false;
      window.clearTimeout(timer);
      media?.getTracks().forEach(track=>track.stop());
      if (element.srcObject === media) element.srcObject = null;
    };
    const fail = () => { if (active) setState("denied"); stop(); };
    const open = async () => {
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:960}},audio:false
        });
        if (!active) return stop();
        element.srcObject = media;
        await element.play();
        if (!active) return;
        setState("live");
        let detector: Detector | undefined;
        const DetectorAPI = (window as Window & {BarcodeDetector?: DetectorClass}).BarcodeDetector;
        if (DetectorAPI) {
          try { detector = new DetectorAPI({formats:["qr_code"]}); } catch { /* use jsQR */ }
        }
        let decode: Decoder | undefined;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", {willReadFrequently:true});
        const frame = async () => {
          if (!active) return;
          let value: string | undefined;
          if (!document.hidden && element.readyState >= 2 && element.videoWidth) {
            if (detector) {
              try { value = (await detector.detect(element))[0]?.rawValue; }
              catch { detector = undefined; }
            } else {
              if (!ctx) return fail();
              try {
                decode ??= (await import("jsqr")).default;
                if (!active) return;
                const side = Math.min(element.videoWidth, element.videoHeight);
                const size = Math.min(side, 560);
                if (canvas.width !== size) canvas.width = canvas.height = size;
                ctx.drawImage(element, (element.videoWidth-side)/2, (element.videoHeight-side)/2, side, side, 0, 0, size, size);
                value = decode(ctx.getImageData(0,0,size,size).data, size, size, {inversionAttempts:"dontInvert"})?.data;
              } catch { return fail(); }
            }
          }
          if (!active) return;
          if (value) { stop(); read(value); return; }
          // No concurrent detections and no animation loop while the camera is closed.
          timer = window.setTimeout(frame, document.hidden ? 600 : 130);
        };
        void frame();
      } catch { fail(); }
    };
    timer = window.setTimeout(open,0);
    return stop;
  }, []);
  return state==="denied" ? <div className="camera-denied" role="status">
    <CameraSlashIcon size={34} weight="duotone"/>
    {en?"Camera unavailable. Enter the code instead.":"Камера недоступна. Введи код вручную."}
  </div> : <div className="camera-window">
    <video ref={video} playsInline muted aria-label={en?"Scan QR code":"Сканировать QR-код"}/>
    <div aria-hidden="true"><i/></div>
    {state==="opening"&&<span role="status">{en?"Starting camera…":"Включаем камеру…"}</span>}
  </div>;
}
