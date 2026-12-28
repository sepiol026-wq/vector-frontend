"use client";
import {OfficialBadge} from "./OfficialBadge";

import Link from "next/link";
import { memo, type PointerEvent } from "react";
import { ArrowDownIcon, CodeIcon,  ChatCircleIcon } from "@phosphor-icons/react";
import { authorName, describe, downloadFor, pathFor, platformLabel, prettyName, trackVisit, type Card, type Vote } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";
import { AddToCollectionButton } from "./AddToCollectionButton";
import { ModuleRatingPanel } from "./ModuleRatingPanel";
import { ModuleBanner } from "./ModuleBanner";

export function Byline({item,lang}:{item:Card;lang:Lang}) {
  return <Link className="byline" href={"/developers/"+encodeURIComponent(item.source_owner)} prefetch={false}>
    <span>{authorName(item)}</span>
    {item.is_official_developer&&<OfficialBadge size={16} title={lang==="ru"?"Подтверждённый автор":"Verified author"}/>}
  </Link>;
}

function light(event:PointerEvent<HTMLElement>){
  if(event.pointerType!=="mouse")return;
  const target=event.currentTarget;
  const rect=target.getBoundingClientRect();
  target.style.setProperty("--light-x",(event.clientX-rect.left)+"px");
  target.style.setProperty("--light-y",(event.clientY-rect.top)+"px");
}

type Props={
  item:Card;lang:Lang;priority?:boolean;onOpen?:(item:Card)=>void;
  userAction?:Vote|null;saved?:boolean;
};
export const CatalogCard=memo(function CatalogCard({item,lang,priority=false,onOpen,userAction=null,saved}:Props) {
  const en=lang==="en";
  const path=pathFor(item);
  const download=downloadFor(item);
  const name=prettyName(item);
  const description=describe(item,lang);
  const label=en?"Download":"Скачать";
  const props={moduleName:item.name,owner:item.source_owner,platform:item.platform,lang};
  return <article className="tile" onPointerMove={light} data-platform={item.platform}>
    <ModuleBanner src={item.banner} alt={name} context={description} priority={priority}/>
    <div className="tile-top">
      <span className="platform-label"><i/>{platformLabel(item.platform)}</span>
      <AddToCollectionButton {...props} compact saved={saved??item.saved}/>
    </div>
    <div className="tile-copy">
      <div className="tile-title">
        <h3><a href={path} aria-haspopup={onOpen?"dialog":undefined}
          onClick={event=>{
            if(onOpen&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
              event.preventDefault();
              onOpen(item);
            }else trackVisit(item);
          }}>{name}</a></h3>
        {item.version&&item.version!=="unknown"&&<span className="tile-version" title={item.version}>{/^v/i.test(item.version)?"":"v"}{item.version}</span>}
      </div>
      <Byline item={item} lang={lang}/>
      <p>{description||(en?"Open the module to see available commands.":"Доступные команды есть в обзоре модуля.")}</p>
    </div>
    <div className="tile-bottom">
      <ModuleRatingPanel {...props} small initial={{likes:item.likes??0,dislikes:item.dislikes??0,userAction:item.user_action===undefined?userAction:item.user_action}}/>
      {<Link className="tile-comments" prefetch={false} href={path+"#module-comments"} aria-label={(en?"Discussion":"Обсуждение")+" · "+item.comments_count}><ChatCircleIcon size={17}/>{item.comments_count??0}</Link>}
      <Link className="tile-code v-icon" prefetch={false} href={path+"#module-code"} onClick={()=>trackVisit(item)}
        title={en?"View source":"Смотреть код"} aria-label={(en?"Source":"Код")+" · "+name}><CodeIcon size={20}/></Link>
      {download&&<a href={download} data-filename={name+(item.platform==="hotaru"?".hmod":".py")} className="tile-download v-icon" onClick={()=>trackVisit(item)} download
        title={label} aria-label={label+" · "+name}><ArrowDownIcon weight="bold" size={18}/></a>}
    </div>
  </article>;
});

export function LoadingCards({count=4}:{count?:number}){
  return Array.from({length:count},(_,i)=><article className="tile pending" aria-hidden="true" key={i}>
    <div className="cover v-skeleton"/>
    <div className="tile-copy"><div className="v-skeleton"/><div className="v-skeleton"/><div className="v-skeleton"/></div>
    <div className="tile-bottom"/>
  </article>);
}
