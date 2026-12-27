"use client";
import { useState, useEffect } from "react";
import { CornersOutIcon, VibrateIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { haptic, option, setOption, supported, telegram } from "@/lib/tactile";
import type { Lang } from "@/lib/lang";

export function NativeSettings({lang}:{lang:Lang}){
  const [capable,setCapable]=useState(false);
  const [vibration,setVibration]=useState(true);
  const [canExpand,setCanExpand]=useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  const en=lang==="en";
  useEffect(()=>{
    const sync=()=>{
      const app=telegram();
      setCapable(Boolean((app?.initData&&app.HapticFeedback&&supported(app,"6.1"))||(navigator.maxTouchPoints&&typeof navigator.vibrate==="function")));
      setVibration(option("haptics"));
      setCanExpand(Boolean(app?.initData&&app.requestFullscreen&&app.exitFullscreen&&supported(app,"8.0")));
      setFullscreen(!!app?.isFullscreen);
    };
    sync();
    window.addEventListener("vector-native",sync);
    return ()=>window.removeEventListener("vector-native",sync);
  },[]);
  const expand=()=>{
    const app=telegram();
    if(!app)return;
    try{
      if(fullscreen)app.exitFullscreen?.();else app.requestFullscreen?.();
      setOption("fullscreen",!fullscreen);
    }catch{toast.error(en?"Fullscreen is unavailable":"Полноэкранный режим недоступен")}
  };
  if(!capable&&!canExpand)return null;
  return <section className="v-pane native-settings">
    {capable&&<button type="button" role="switch" aria-checked={vibration} data-no-pulse onClick={()=>{
      setOption("haptics",!vibration);setVibration(!vibration);
      if(!vibration)haptic("medium");
    }}><VibrateIcon size={22}/>{en?"Haptic feedback":"Тактильный отклик"}<i/></button>}
    {canExpand&&<button type="button" role="switch" aria-checked={fullscreen} onClick={expand}>
      <CornersOutIcon size={22}/>{en?"Fullscreen":"На весь экран"}<i/></button>}
  </section>;
}
