"use client";
import {useEffect,useState} from "react";
import {CheckIcon,PaletteIcon,SlidersHorizontalIcon,XIcon} from "@phosphor-icons/react";
import {Appearance} from "./Appearance";
import {ScenePicker} from "./Scenes";
import {ModalPresence} from "./ModalPresence";
import {NativeSettings} from "./NativeSettings";
import type {Lang} from "@/lib/lang";
import "./studio.css";

const choices=[
  ["auto","С пейзажем","Match scene"],["glacier","Лёд","Ice"],["iris","Ирис","Iris"],
  ["coral","Коралл","Coral"],["honey","Мёд","Honey"],["lime","Лайм","Lime"],["silver","Серебро","Silver"],
] as const;
type Option="accent"|"density"|"motion"|"glass";
function current(key:Option){
  return document.documentElement.dataset[key]||"auto";
}
function setting(key:Option,next:string){
  document.documentElement.dataset[key]=next;
  document.cookie="vector_"+key+"="+next+"; Path=/; Max-Age=31536000; SameSite=Lax";
  window.dispatchEvent(new Event("vector-preferences"));
}
export function Tune({lang}:{lang:Lang}){
  const en=lang==="en";
  const [,redraw]=useState(0);
  useEffect(()=>{
    const sync=()=>redraw(v=>v+1);
    sync();
    window.addEventListener("vector-preferences",sync);
    return ()=>window.removeEventListener("vector-preferences",sync);
  },[]);
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const read=(key:Option)=>ready?current(key):"auto";
  return <div className="design-settings">
    <fieldset className="color-row">
      <legend>{en?"Accent":"Акцент"}</legend>
      <div>{choices.map(([value,ru,label])=><button type="button" className="paint" key={value}
         data-accent={value} onClick={()=>setting("accent",value)} title={en?label:ru}
         aria-label={en?label:ru} aria-pressed={read("accent")===value}>
        <i>{read("accent")===value&&<CheckIcon size={16} weight="bold"/>}</i>
      </button>)}</div>
    </fieldset>
    {([
      ["density",en?"Cards":"Карточки",[["auto",en?"Regular":"Обычные"],["compact",en?"Compact":"Компактные"],["large",en?"Large":"Крупные"]]],
      ["motion",en?"Motion":"Анимация",[["auto",en?"Fluid":"Плавная"],["fast",en?"Fast":"Быстрая"],["off",en?"Off":"Без анимации"]]],
      ["glass",en?"Glass":"Стекло",[["auto",en?"Lens":"Линза"],["matte",en?"Frosted":"Матовое"],["solid",en?"Solid":"Плотное"]]],
    ] as const).map(([key,title,options])=><fieldset className="tune-row" key={key}><legend>{title}</legend>
      <div>{options.map(([value,label])=><button key={value} type="button" aria-pressed={read(key)===value} onClick={()=>setting(key,value)}>{label}</button>)}</div>
    </fieldset>)}
  </div>;
}

export function Studio({lang}:{lang:Lang}){
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    const show=()=>setOpen(true);
    window.addEventListener("vector-open-studio",show);
    return ()=>window.removeEventListener("vector-open-studio",show);
  },[]);
  const title=lang==="ru"?"Оформление":"Appearance";
  return <>
    <button className="v-icon v-glass studio-trigger" type="button" onClick={()=>setOpen(true)} title={title} aria-label={title}><SlidersHorizontalIcon size={22}/></button>
    <ModalPresence open={open} label={title} onClose={()=>setOpen(false)}>
      <div className="studio">
        <button className="modal-close" aria-label={lang==="ru"?"Закрыть":"Close"} onClick={()=>setOpen(false)}><XIcon size={19}/></button>
        <h2><PaletteIcon weight="duotone" size={27}/>{title}</h2>
        <div className="studio-preview" aria-hidden><i/><b>Vector</b><em/></div>
        <ScenePicker lang={lang}/>
        <Tune lang={lang}/>
        <Appearance lang={lang}/>
        <NativeSettings lang={lang}/>
        <button type="button" className="v-action primary" onClick={()=>setOpen(false)}>{lang==="ru"?"Готово":"Done"}</button>
      </div>
    </ModalPresence>
  </>;
}
