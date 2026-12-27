"use client";

import { Glass, GlassDiv, animateGlassValue, deriveGlass, glassValue, useLensWobble } from "@samasante/liquid-glass";
import { useLayoutEffect, useRef, useState } from "react";
import "./liquid.css";

export function Liquid({index}:{index:number}) {
  const ref=useRef<HTMLDivElement>(null);
  const last=useRef(-1);
  const hold=useRef(0);
  const kick=useRef(()=>{});
  const [signals]=useState(()=>{
    const x=glassValue(0), stretch=glassValue(0);
    return {x,stretch,sx:deriveGlass([stretch],()=>1+stretch.get()*.55),sy:deriveGlass([stretch],()=>1-stretch.get()*.38)};
  });
  useLensWobble(signals.x,signals.stretch,hold,kick);
  useLayoutEffect(()=>{
    const el=ref.current, rail=el?.parentElement;
    if(!el||!rail)return;
    const item=rail.querySelectorAll<HTMLElement>(":scope > button,:scope > a,:scope > span")[index];
    el.hidden=!item;
    if(!item){last.current=-1;return}
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    let target=-1;
    let motion:ReturnType<typeof animateGlassValue>|undefined;
    function align(){
      if(!el||!rail||!item)return;
      const section=rail.classList.contains("section-tabs");
      const inset=section?4:0;
      el.style.width=item.offsetWidth+"px";
      el.style.height=item.offsetHeight-inset*2+"px";
      el.style.top=item.offsetTop+inset+"px";
      const x=item.offsetLeft;
      el.style.setProperty("--still",x+"px");
      if(target!==x||reduce.matches){
        target=x;
        motion?.stop();
        motion=animateGlassValue(signals.x,x,{duration:last.current<0||last.current===index||reduce.matches?0:.34});
      }
      last.current=index;
    }
    align();
    const observer=new ResizeObserver(align);
    observer.observe(rail);
    observer.observe(item);
    window.addEventListener("resize",align);
    return ()=>{motion?.stop();observer.disconnect();window.removeEventListener("resize",align)};
  },[index,signals]);
  return <GlassDiv className="liquid" ref={ref} x={signals.x} scaleX={signals.sx} scaleY={signals.sy} aria-hidden="true"><Glass style={{width:"100%",height:"100%",borderRadius:32,background:"rgba(255,255,255,.115)"}} /></GlassDiv>;
}
