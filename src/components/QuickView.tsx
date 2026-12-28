"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownIcon, ArrowUpRightIcon, CaretLeftIcon, CaretRightIcon, CodeIcon, CopyIcon, XIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { describe, downloadFor, json, pathFor, platformLabel, prettyName, type Card } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";
import type { ModuleCommand } from "@/lib/module-view";
import { ModalPresence } from "./ModalPresence";
import { AddToCollectionButton } from "./AddToCollectionButton";
import { ModuleBanner } from "./ModuleBanner";
import { Byline } from "./CatalogCard";
import { CommandCopy } from "./ModuleSections";

type Preview={commands:ModuleCommand[];total:number;dependencies?:string[]};
function Commands({item,lang}:{item:Card;lang:Lang}){
  const [detail,setDetail]=useState<Preview|null>(item.preview??null);
  const [error,setError]=useState(false);
  const en=lang==="en";
  useEffect(()=>{
    if(item.preview)return;
    const controller=new AbortController();
    const url="/api/web/module-view/"+encodeURIComponent(item.source_owner)+"/"+encodeURIComponent(item.name)+"?platform="+item.platform+"&preview=1";
    json<Preview>(url,{signal:controller.signal})
      .then(data=>{if(data.commands)setDetail(data);else setError(true)})
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[item]);
  if(error)return <Link className="v-text-link" href={pathFor(item)} prefetch={false}>{en?"View commands on module page":"Смотреть команды на странице модуля"}<ArrowUpRightIcon/></Link>;
  if(!detail)return <div className="v-skeleton cmd-pending"/>;
  if(!detail.total)return null;
  return <div className="peek-commands">
    <strong>{en?"Commands":"Команды"} <span>{detail.total}</span></strong>
    {detail.commands.slice(0,4).map((cmd,i)=>{
      const value=cmd.is_inline?"@"+cmd.cmd.replace(/^@/,""):"."+cmd.cmd.replace(/^\./,"");
      return <div className="peek-cmd" key={cmd.cmd+i}>
        <code>{value}</code><span>{(!en&&cmd.desc_ru)||cmd.desc}</span><CommandCopy lang={lang} value={value}/>
      </div>;
    })}
  </div>;
}

type Props={item:Card|null;lang:Lang;close:()=>void;previous?:()=>void;next?:()=>void;position:number;size:number};

export function QuickView({item,lang,close,previous,next,position,size}:Props){
  const en=lang==="en";
  const last=useRef(item);
  const pane=useRef<HTMLDivElement>(null);
  const touch=useRef<{x:number;y:number}|null>(null);
  const visible=item||last.current;
  useEffect(()=>{
    if(item)last.current=item;
    if(pane.current)pane.current.scrollTop=0;
  },[item]);
  useEffect(()=>{
    if(!item)return;
    const onKey=(e:KeyboardEvent)=>{
      if(e.metaKey||e.ctrlKey||e.altKey||document.querySelectorAll("dialog[open]").length!==1)return;
      if(e.key==="ArrowLeft")previous?.();
      if(e.key==="ArrowRight")next?.();
    };
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[previous,next,item]);
  if(!visible)return null;
  const name=prettyName(visible);
  const path=pathFor(visible);
  const download=downloadFor(visible);
  const copy=async()=>{
    try{await navigator.clipboard.writeText(location.origin+path);toast.success(en?"Link copied":"Ссылка скопирована")}
    catch{toast.error(en?"Could not copy link":"Не удалось скопировать ссылку")}
  };
  return <ModalPresence open={!!item} onClose={close} label={name}>
    <div ref={pane} className="peek" onTouchStart={e=>{
        const pt=e.touches[0];touch.current=e.touches.length===1&&pt?{x:pt.clientX,y:pt.clientY}:null;
      }} onTouchEnd={e=>{
        const pt=e.changedTouches[0],start=touch.current;touch.current=null;
        if(!pt||!start||document.querySelectorAll("dialog[open]").length!==1)return;
        const dx=pt.clientX-start.x;
        if(Math.abs(dx)>68&&Math.abs(dx)>2*Math.abs(pt.clientY-start.y))(dx>0?previous:next)?.();
      }}>
      <div className="peek-bar">
        <button type="button" className="v-icon" disabled={!previous} onClick={previous} aria-label={en?"Previous module":"Предыдущий модуль"}><CaretLeftIcon size={19}/></button>
        <span>{position+1} / {size}</span>
        <button type="button" className="v-icon" disabled={!next} onClick={next} aria-label={en?"Next module":"Следующий модуль"}><CaretRightIcon size={19}/></button>
        <button type="button" className="v-icon" onClick={()=>void copy()} title={en?"Copy link":"Копировать ссылку"} aria-label={en?"Copy link":"Копировать ссылку"}><CopyIcon size={20}/></button>
        <button type="button" className="v-icon" onClick={close} aria-label={en?"Close":"Закрыть"}><XIcon size={20}/></button>
      </div>
      <div key={visible.id} className="peek-page">
        <ModuleBanner src={visible.banner} alt={name} context={visible.description} priority/>
        <div className="peek-content">
          <div className="peek-meta">{platformLabel(visible.platform)} {visible.version&&" · "+visible.version}<Byline item={visible} lang={lang}/></div>
          <h2>{name}</h2>
          <p>{describe(visible,lang)}</p>
          <Commands item={visible} lang={lang}/>
        </div>
      </div>
      <div className="peek-actions">
        <Link prefetch={true} href={path} className="v-action primary">{en?"Open module":"Открыть модуль"}<ArrowUpRightIcon size={18} weight="bold"/></Link>
        <Link href={path+"#module-code"} className="v-icon" prefetch={false} aria-label={en?"View code":"Смотреть код"}><CodeIcon size={22}/></Link>
        <AddToCollectionButton saved={visible.saved} moduleName={visible.name} owner={visible.source_owner} lang={lang} platform={visible.platform} compact key={visible.id}/>
        {download&&<a href={download} data-filename={name+(visible.platform==="hotaru"?".hmod":".py")} className="v-icon" download aria-label={en?"Download":"Скачать"}><ArrowDownIcon size={20}/></a>}
      </div>
    </div>
  </ModalPresence>;
}
