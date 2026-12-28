"use client";

import { useEffect, useRef, useState } from "react";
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
