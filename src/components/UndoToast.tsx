"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowCounterClockwiseIcon,CheckIcon,CircleNotchIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {haptic} from "@/lib/tactile";
import type {Lang} from "@/lib/lang";

type Options={
  title:string;subject:string;lang:Lang;undo:()=>Promise<void>;noticeId?:string;
};
type Phase="ready"|"busy"|"failed"|"done";
const lifetime=15_000;

// The server retains a deleted collection for 60 s. Even when the page is in
// the background leave a margin for the restore request to reach the server.
export function undoNotice(options:Options){
  const expires=Date.now()+52_000;
  return toast.custom(id=><UndoToast key={expires} {...options} expires={expires} id={id}/>,
    {id:options.noticeId,className:"vector-recovery",duration:Infinity});
}

function UndoToast({id,title,subject,lang,undo,expires}:Options&{id:string|number;expires:number}){
  const en=lang==="en",meter=useRef<SVGCircleElement>(null),left=useRef(lifetime),locked=useRef(false);
  const [seconds,show]=useState(lifetime/1000),[phase,setPhase]=useState<Phase>("ready");
  const [hover,setHover]=useState(false),[held,setHeld]=useState(false),[focus,setFocus]=useState(false);
  const [hidden,setHidden]=useState(false);
  const paused=hover||held||focus||hidden;
  useEffect(()=>{
    const update=()=>setHidden(document.hidden||!!document.querySelector("dialog[open]"));
    const release=()=>setHeld(false);
    update();
    document.addEventListener("visibilitychange",update);
    window.addEventListener("vector-modal",update);
    window.addEventListener("pointerup",release);
    window.addEventListener("pointercancel",release);
    return ()=>{
      document.removeEventListener("visibilitychange",update);
      window.removeEventListener("vector-modal",update);
      window.removeEventListener("pointerup",release);
      window.removeEventListener("pointercancel",release);
    };
  },[]);
  useEffect(()=>{
    if(phase==="busy")return;
    if(phase==="done"){
      const remove=setTimeout(()=>toast.dismiss(id),1650);
      return ()=>clearTimeout(remove);
    }
    const start=Date.now();
    const remaining=Math.max(0,Math.min(left.current,expires-start));
    let timer:ReturnType<typeof setTimeout>;
    let animation:Animation|undefined;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.motion==="off";
    const current=()=>Math.min(expires-Date.now(),remaining-(paused?0:Date.now()-start));
    const offset=(ms:number)=>100-100*ms/lifetime;
    const draw=()=>{
      const rest=current();
      if(rest<=0){toast.dismiss(id);return}
      show(Math.ceil(rest/1000));
      if(meter.current&&(reduced||paused))meter.current.style.strokeDashoffset=String(offset(rest));
      timer=setTimeout(draw,paused?Math.min(expires-Date.now(),1000):rest%1000+12);
    };
    if(meter.current&&!paused&&!reduced&&remaining>0){
      animation=meter.current.animate([{strokeDashoffset:offset(remaining)},{strokeDashoffset:100}],{duration:remaining,fill:"forwards"});
    }
    draw();
    return ()=>{left.current=Math.max(0,current());clearTimeout(timer);animation?.cancel()};
  },[phase,paused,id,expires]);

  async function restore(){
    if(locked.current||Date.now()>=expires)return;
    locked.current=true;
    haptic("light");setPhase("busy");
    try{await undo();setPhase("done");haptic("success")}
    catch{
      left.current=Math.max(6000,left.current);
      setPhase("failed");locked.current=false;haptic("error");
    }
  }
  const done=phase==="done",pending=phase==="busy";
  return <div className="undo-notice" data-phase={phase}
    onPointerEnter={e=>{if(e.pointerType==="mouse")setHover(true)}} onPointerLeave={()=>setHover(false)}
    onPointerDown={()=>setHeld(true)} onLostPointerCapture={()=>setHeld(false)}
    onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)}>
    <div className="undo-meter" aria-hidden="true">
      {done?<CheckIcon size={22} weight="bold"/>:pending?<CircleNotchIcon size={25} className="undo-spinner"/>:
        <><svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor">
          <circle cx="20" cy="20" r="17" strokeWidth="2.6" opacity=".17"/>
          <circle ref={meter} cx="20" cy="20" r="17" pathLength="100" strokeDasharray="100" strokeLinecap="round" strokeWidth="2.6"/>
        </svg><b>{seconds}</b></>}
    </div>
    <div className="undo-text">
      <strong>{done?(en?"Restored":"Восстановлено"):pending?(en?"Restoring…":"Возвращаю…"):phase==="failed"?(en?"Couldn’t restore":"Не удалось вернуть"):title}</strong>
      <span>{subject}</span>
    </div>
    {!done&&<button type="button" className="undo-action" disabled={pending} onClick={restore}
      aria-label={phase==="failed"?(en?"Retry":"Повторить"):(en?"Undo":"Вернуть")}>
      <ArrowCounterClockwiseIcon size={18} weight="bold"/>{phase==="failed"?(en?"Retry":"Повторить"):(en?"Undo":"Вернуть")}
    </button>}
  </div>;
}
