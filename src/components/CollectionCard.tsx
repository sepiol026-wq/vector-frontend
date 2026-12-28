"use client";
import {coverUrl} from "./CollectionCover";
import {ModuleBanner} from "./ModuleBanner";
import {OfficialBadge} from "./OfficialBadge";
import Link from "next/link";
import { ArrowUpRightIcon, GlobeIcon, LinkIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { UserAvatar } from "./UserAvatar";
import type { Collection } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";

export function privacyLabel(privacy:string, lang:Lang) {
  const en=lang==="en";
  return privacy==="public"?(en?"Public":"Публичная"):privacy==="unlisted"?(en?"By link":"По ссылке"):(en?"Private":"Приватная");
}
export function CollectionCard({collection:c, lang}:{collection:Collection;lang:Lang}) {
  const Icon=c.privacy==="public"?GlobeIcon:c.privacy==="unlisted"?LinkIcon:LockSimpleIcon;
  const n=c._count.modules;
  const words=lang==="en"?(n===1?"module":"modules"):{one:"модуль",few:"модуля",many:"модулей",other:"модуля",zero:"модулей",two:"модуля"}[new Intl.PluralRules("ru").select(n)];
  const color=Array.from(c.slug).reduce((a,b)=>a+b.charCodeAt(0),0)%5;
  return <Link className="folder-tile" href={"/collections/"+encodeURIComponent(c.slug)} prefetch={false} data-color={color}>
    {c.banner?<span className="folder-art"><img alt="" src={coverUrl(c.slug,c.banner.version,true)} loading="lazy" decoding="async"/></span>:
      c.covers?.length?<span className="folder-collage" aria-hidden="true">{c.covers.slice(0,3).map((m,i)=><ModuleBanner key={i} alt={m.name} context={m.description} src={m.banner}/>)}</span>:null}
    <span className="folder-top">
      <span className="folder-glyph" aria-hidden="true"><i/><i/></span>
      <span><Icon size={16}/>{privacyLabel(c.privacy,lang)}</span>
      <ArrowUpRightIcon size={19}/>
    </span>
    <h3>{c.name}</h3>
    {c.description&&<p>{c.description}</p>}
    <span className="folder-bottom">{n} {words}
      {c.show_author&&c.owner?.display_name&&<span className="folder-user">
        <UserAvatar size={24} user={{...c.owner,display_name:c.owner.display_name}}/>
        <span>{c.owner.display_name}</span>{c.owner.is_official_developer&&<OfficialBadge size={16} title={lang==="ru"?"Подтверждённый автор":"Verified author"}/>}
      </span>}
    </span>
  </Link>;
}
