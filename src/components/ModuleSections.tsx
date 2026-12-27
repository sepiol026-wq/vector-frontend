"use client";

import { Liquid } from "./Liquid";
import { useEffect, useRef, useState, type ReactNode } from "react";

const ids = ["module-commands","module-code","module-revisions","module-comments"];

export function ModuleSections({lang, initial, children}: {lang:string; initial:number; children:ReactNode[]}) {
  const [selected,setSelected]=useState(initial);
  const [visited,setVisited]=useState([initial]);
  const wrap=useRef<HTMLDivElement>(null);
  const labels=lang==="ru"?["Обзор","Код","Версии","Обсуждение"]:["Overview","Source","Versions","Discussion"];
  function select(next:number){
    setVisited(old=>old.includes(next)?old:[...old,next]);
    setSelected(next);
  }
  useEffect(()=>{
    function sync(){
      const hash=location.hash.slice(1);
      const index=ids.indexOf(hash);
      select(index<0?initial:index);
      if(index>=0) requestAnimationFrame(()=>wrap.current?.scrollIntoView({block:"start"}));
    }
    sync();
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[initial]);
  function open(i:number){
    select(i);
    history.replaceState(history.state,"","#"+ids[i]);
    requestAnimationFrame(()=>{
      const top=wrap.current?.getBoundingClientRect().top??0;
      const mobile=innerWidth<800;
      const available=innerHeight-(mobile?104:24);
      const size=wrap.current?.offsetHeight??0;
      const delta=top<0?top-12:Math.min(top-12,top+Math.min(size,mobile?420:320)-available);
      if(top<0||delta>0)window.scrollBy({top:delta,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    });
  }
  return <div ref={wrap} className="sections-wrap">
    <div role="tablist" aria-label={lang==="ru"?"Разделы модуля":"Module sections"} className="section-tabs">
      <Liquid index={selected} />
      {labels.map((label,i)=><button key={label} id={"tab-"+ids[i]} type="button" role="tab" aria-selected={selected===i} aria-controls={ids[i]} tabIndex={selected===i?0:-1} onClick={()=>open(i)} onKeyDown={e=>{
        const next=({ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3} as Record<string,number>)[e.key];
        if(next===undefined)return;
        e.preventDefault();
        open(next);
        document.getElementById("tab-"+ids[next])?.focus({preventScroll:true});
      }}>{label}</button>)}
    </div>
    {ids.map((id,i)=><div role="tabpanel" tabIndex={0} aria-labelledby={"tab-"+id} key={id} hidden={selected!==i} id={id} className="section-view">{visited.includes(i)?children[i]:null}</div>)}
  </div>
}

export function CommandCopy({value,lang}:{value:string;lang:string}){
  const [status,setStatus]=useState("idle");
  const timer=useRef<number|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const label=status==="copied"?(lang==="ru"?"Скопировано":"Copied"):status==="error"?(lang==="ru"?"Ошибка копирования":"Copy failed"):(lang==="ru"?"Скопировать":"Copy");
  return <button type="button" className="cmd-copy" title={label} aria-label={label+" "+value} aria-live="polite" onClick={async()=>{
    try{await navigator.clipboard.writeText(value);setStatus("copied")}catch{setStatus("error")}
    clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>setStatus("idle"),1600);
  }}><svg key={status} width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" viewBox="0 0 24 24">{status==="copied"?<path d="m4 12 5 5L20 6"/>:status==="error"?<path d="m6 6 12 12M6 18 18 6"/>:<><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2"/></>}</svg></button>
}
