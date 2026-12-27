"use client";

import { useEffect, useState } from "react";

export function Appearance({lang}:{lang:"ru"|"en"}){
  const [choice,setChoice]=useState("dark");
  useEffect(()=>{
    const sync=()=>setChoice(document.documentElement.dataset.theme==="amoled"?"amoled":"dark");
    sync();
    window.addEventListener("pageshow",sync);
    return ()=>window.removeEventListener("pageshow",sync);
  },[]);
  function change(value:string){
    document.documentElement.dataset.theme=value;
    document.cookie="vector_theme="+value+"; Path=/; Max-Age=31536000; SameSite=Lax";
    try { localStorage.setItem("vector_theme",value) } catch {}
    setChoice(value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content",value==="amoled"?"#000000":"#101012");
  }
  return <fieldset className="appearance"><legend>{lang==="ru"?"Оформление":"Appearance"}</legend>
    {["dark","amoled"].map(value=><label key={value} data-sample={value}>
      <input type="radio" name="vector-theme" checked={choice===value} value={value} onChange={()=>change(value)}/>
      <span className="theme-sample" aria-hidden="true"><svg viewBox="0 0 160 80" fill="none">
        <path d="M14 15h4l6 11 6-11h4l-10 18zM21 15h6l-3 6z" fill="currentColor"/>
        <rect x="42" y="20" width="47" height="6" rx="3" fill="currentColor"/>
        <circle cx="139" cy="23" r="8" fill="currentColor" opacity=".24"/>
        <rect x="14" y="43" width="132" height="26" rx="8" fill="currentColor" opacity=".09"/>
        <circle cx="28" cy="56" r="6" fill="currentColor" opacity=".6"/>
        <path d="M42 53h53M42 60h31" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".45"/>
      </svg></span>
      <span className="theme-name">{value==="amoled"?"AMOLED":lang==="ru"?"Тёмная":"Dark"}<i aria-hidden="true"/></span>
    </label>)}
  </fieldset>;
}
