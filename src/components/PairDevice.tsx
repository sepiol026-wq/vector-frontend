"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, CheckCircleIcon, CircleNotchIcon, DeviceMobileCameraIcon, DevicesIcon, ScanIcon, XIcon } from "@phosphor-icons/react";
import { haptic, supported, telegram } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";
import { ModalPresence } from "./ModalPresence";
import { QrScanner, scanLink } from "./QrScanner";

type Preview = {confirmation: string; device: string; code: string; expires_at: string};
type Step = "closed" | "camera" | "manual" | "lookup" | "review" | "approve" | "done" | "error";
type Failure = "invalid" | "expired" | "network" | "limit" | "session";
type Params = {action:"preview";code:string;bot?:string} | {action:"approve";confirmation:string};

export async function pairingRequest(data: Params, signal: AbortSignal) {
  const res = await fetch("/api/auth/telegram/approve", {
    method:"POST", cache:"no-store", signal:AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)
  });
  if (!res.ok) throw new Error(res.status===401?"session":res.status===429?"limit":res.status===400?"invalid":res.status>=500?"network":"expired");
  return res.json();
}

export function PairDevice({lang,onPaired}:{lang:Lang;onPaired:()=>void}) {
  const en = lang==="en";
  const [step,setStep] = useState<Step>("closed");
  const [code,setCode] = useState("");
  const [preview,setPreview] = useState<Preview>();
  const [failure,setFailure] = useState<Failure>("invalid");
  const controller = useRef<AbortController|null>(null);
  const closeNative = useRef<(()=>void)|null>(null);
  const pending = step==="lookup" || step==="approve";
  useEffect(()=>()=>{ controller.current?.abort(); closeNative.current?.(); },[]);
  useEffect(()=>{
    if (step!=="review" || !preview) return;
    const id = window.setTimeout(()=>{setFailure("expired");setStep("error")},Math.max(0,Date.parse(preview.expires_at)-Date.now()));
    return ()=>window.clearTimeout(id);
  },[step,preview]);
  useEffect(()=>{
    if (step!=="done") return;
    // The new browser can be asleep. Refresh again on focus in Sessions.
    const id = window.setTimeout(onPaired,2300);
    return ()=>window.clearTimeout(id);
  },[step,onPaired]);

  const close = () => {
    closeNative.current?.(); controller.current?.abort();
    if (step==="done") onPaired();
    setStep("closed"); setCode(""); setPreview(undefined);
  };
  const error = (reason: unknown) => {
    const message = reason instanceof Error ? reason.message : "";
    setFailure(["invalid","expired","session","limit"].includes(message) ? message as Failure : "network");
    setStep("error"); haptic("error");
  };
  const send = async (data: Params) => {
    if (controller.current && !controller.current.signal.aborted) return;
    const attempt = new AbortController();
    controller.current = attempt;
    setStep(data.action==="preview"?"lookup":"approve");
    try {
      const result = await pairingRequest(data,attempt.signal);
      if (attempt.signal.aborted) return;
      if (data.action==="preview") {
        setPreview(result);setStep("review");haptic("light");
      } else {
        setStep("done");haptic("success");
      }
    } catch (reason) { if (!attempt.signal.aborted) error(reason); }
    finally { if(controller.current===attempt) controller.current=null; }
  };
  const onRead = (raw:string) => {
    const result = scanLink(raw);
    if (!result) {error(new Error("invalid"));return;}
    void send({action:"preview",...result});
  };
  const scan = () => {
    haptic("light");
    const app = telegram();
    if (app?.initData && app.showScanQrPopup && supported(app,"6.4")) {
      let live = true;
      const detach = () => {
        live = false; app.offEvent?.("scanQrPopupClosed",detach); closeNative.current=null;
      };
      closeNative.current?.();
      closeNative.current=()=>{detach();app.closeScanQrPopup?.()};
      try {
        app.onEvent?.("scanQrPopupClosed",detach);
        setStep("manual");
        app.showScanQrPopup({text:en?"Scan the QR code on the Vector sign-in screen":"Наведи камеру на QR-код со страницы входа в Vector"},raw=>{
          if (!live) return true;
          detach();onRead(raw);
          return true;
        });
        return;
      } catch { detach(); }
    }
    setStep("camera");
  };
  const messages:Record<Failure,string> = en ? {
    invalid:"This isn’t a Vector QR code.",expired:"Code expired or already used. Get a new one on the sign-in page.",
    network:"No connection. Please try again.",limit:"Too many attempts. Wait a minute.",session:"Sign in again on this device."
  } : {
    invalid:"Это не QR-код для входа в Vector.",expired:"Код устарел или уже использован. Запроси новый на странице входа.",
    network:"Нет связи. Попробуй ещё раз.",limit:"Много попыток. Подожди минуту.",session:"Войди заново на этом устройстве."
  };
  const title = step==="done" ? (en?"Device approved":"Вход подтверждён") :
    step==="review"||step==="approve" ? (en?"Allow sign-in?":"Разрешить вход?") :
    step==="error" ? (en?"Couldn’t sign in":"Не удалось войти") : (en?"Link a device":"Вход на другом устройстве");
  const scanLabel = en?"Scan QR":"Сканировать QR";
  return <>
    <div className="pair-actions">
      <button type="button" className="v-action primary" onClick={scan}><ScanIcon size={22} weight="bold"/>{scanLabel}</button>
      <button type="button" onClick={()=>{haptic("light");setStep("manual")}}>{en?"Enter code":"Ввести код"}</button>
    </div>
    <ModalPresence open={step!=="closed"} label={title} onClose={close} busy={step==="approve"}>
      <section className="access-dialog pair-dialog">
        <button type="button" className="modal-close" aria-label={en?"Close":"Закрыть"} onClick={close} disabled={step==="approve"}><XIcon size={20}/></button>
        <h2>{title}</h2>
        {(step==="camera"||step==="manual") && <>
          {step==="camera" ? <QrScanner lang={lang} onRead={onRead}/> : <DevicesIcon className="pair-mark" size={44} weight="duotone"/>}
          <p>{en?"Open Vector on the new device. Use its QR or six-character code.":"Открой страницу входа Vector на новом устройстве. Сканируй QR или введи шесть символов под ним."}</p>
          <form className="pair-code" onSubmit={event=>{event.preventDefault();if(code.length===6)void send({action:"preview",code})}}>
            <input aria-label={en?"Sign-in code":"Код входа"} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
              placeholder="A1B2C3" value={code} onChange={event=>setCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g,"").slice(0,6))}/>
            <button type="submit" className="v-action primary" disabled={code.length!==6} aria-label={en?"Check code":"Проверить код"}><ArrowRightIcon size={22} weight="bold"/></button>
          </form>
          {step==="manual"&&<button type="button" onClick={scan} className="v-text-link"><DeviceMobileCameraIcon size={19}/>{scanLabel}</button>}
        </>}
        {step==="lookup" && <div className="access-state" role="status"><CircleNotchIcon size={28} className="qr-spin"/>{en?"Checking code…":"Проверяем код…"}</div>}
        {(step==="review"||step==="approve") && preview && <>
          <div className="pair-preview"><DevicesIcon size={32} weight="duotone"/><b>{preview.device||(en?"New device":"Новое устройство")}</b>
            <strong>{preview.code}</strong></div>
          <p>{en?"This device will have access to your account. Confirm only if you see the same code on your own screen.":"Устройство получит доступ к твоему аккаунту. Подтверди, только если видишь этот код на своём экране."}</p>
          <button type="button" className="v-action primary" disabled={pending} onClick={()=>void send({action:"approve",confirmation:preview.confirmation})}>
            {pending ? (en?"Confirming…":"Подтверждаем…") : (en?"Confirm sign-in":"Подтвердить вход")}</button>
          <button type="button" className="v-text-link" onClick={close} disabled={pending}>{en?"Cancel":"Отменить"}</button>
        </>}
        {step==="done"&&<>
          <CheckCircleIcon className="pair-mark" size={50} weight="duotone"/>
          <p role="status">{en?"Go back to the new device. Vector will open automatically.":"Вернись на новое устройство. Vector откроется автоматически."}</p>
          <button type="button" className="v-action primary" onClick={close}>{en?"Done":"Готово"}</button>
        </>}
        {step==="error"&&<>
          <p role="alert">{messages[failure]}</p>
          <button type="button" className="v-action ghost" onClick={scan}>{scanLabel}</button>
          <button type="button" className="v-text-link" onClick={()=>{setCode("");setStep("manual")}}>{en?"Enter code":"Ввести код"}</button>
        </>}
      </section>
    </ModalPresence>
  </>;
}
