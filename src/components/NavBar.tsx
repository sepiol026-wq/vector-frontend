"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftIcon, ChartBarIcon, FolderSimpleIcon, SquaresFourIcon, TranslateIcon, UserCircleIcon } from "@phosphor-icons/react";
import { Inbox } from "./Inbox";
import { UserAvatar } from "./UserAvatar";
import { Studio } from "./Studio";
import { Liquid } from "./Liquid";
import { Optic } from "./Optic";
import type { Lang } from "@/lib/lang";

type Identity = { avatar_key?:string; display_name: string; username: string | null; photo_url: string | null };
type Tab = { label: string; href?: string; active?: boolean; onClick?: () => void };
type Props = {
  user?: Identity | null;
  tabs: Tab[];
  backHref?: string;
  lang: Lang;
  onUserClick?: () => void;
  profile?: boolean;
  onExplore?:()=>void;
};

export function Wordmark({onExplore}:{onExplore?:()=>void}) {
  return <Link className="v-wordmark" href="/" prefetch={false}
    onClick={event=>{if(onExplore && !event.ctrlKey && !event.metaKey && !event.shiftKey){event.preventDefault();onExplore()}}}>
    <svg width="32" height="30" viewBox="0 0 28 26" fill="currentColor" aria-hidden="true">
      <path d="M0 2h6l8 15L22 2h6L15 25h-2zM10 2h8l-4 8z"/>
    </svg>
    Vector
  </Link>;
}

export function Language({lang,compact=false}:{lang:Lang;compact?:boolean}) {
  const [current, setCurrent] = useState(lang);
  const router = useRouter();
  const path = usePathname();
  useEffect(()=>setCurrent(lang),[lang]);
  useEffect(()=>{
    const sync=(event:Event)=>setCurrent((event as CustomEvent<Lang>).detail);
    window.addEventListener("vector-lang-change",sync);
    return ()=>window.removeEventListener("vector-lang-change",sync);
  },[]);
  function change(next:Lang) {
    if(current===next)return;
    document.cookie="vector_lang="+next+"; Path=/; Max-Age=31536000; SameSite=Lax";
    document.documentElement.lang=next;
    const url=new URL(location.href);
    if(url.searchParams.has("lang")){
      url.searchParams.set("lang",next);
      history.replaceState(null,"",url);
    }
    setCurrent(next);
    window.dispatchEvent(new CustomEvent("vector-lang-change",{detail:next}));
    if(!["/","/search","/login"].includes(path))router.refresh();
  }
  if(compact){
    const title=current==="ru"?"Переключить на английский":"Switch to Russian";
    return <button className="v-tab dock-language-button" type="button" aria-label={title} title={title} onClick={()=>change(current==="ru"?"en":"ru")}>
      <TranslateIcon size={22}/><span>{current.toUpperCase()}</span>
    </button>;
  }
  return <div role="group" aria-label={current==="ru"?"Язык":"Language"} className="v-language v-glass">
    {(["ru","en"] as const).map(item=><button type="button" key={item} lang={item} aria-label={item==="ru"?"Русский":"English"}
      aria-pressed={current===item} onClick={()=>change(item)}>{item.toUpperCase()}</button>)}
  </div>;
}

export function NavBar({user:initialUser, tabs, backHref, lang, onUserClick, profile, onExplore}:Props) {
  const router=useRouter();
  const path=usePathname();
  const [user,setUser]=useState(initialUser);
  const en=lang==="en";
  useEffect(()=>setUser(initialUser),[initialUser]);
  useEffect(()=>{
    if(!initialUser)return;
    const ctrl=new AbortController();
    let last=Date.now();
    async function refresh(){
      if(document.hidden||Date.now()-last<60_000)return;
      last=Date.now();
      try{
        const res=await fetch("/api/me",{cache:"no-store",signal:ctrl.signal});
        if(res.status===418){router.replace("/banned");return}
        if(res.status===401){router.refresh();return}
        if(!res.ok)return;
        const data=await res.json();
        if(!ctrl.signal.aborted && data.user){
          setUser(data.user);
          window.dispatchEvent(new CustomEvent("vector-profile-updated",{detail:data}));
        }
      }catch{}
    }
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{ctrl.abort();window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)};
  },[initialUser,router]);
  const active = tabs.findIndex(tab=>tab.active);
  const openProfile = onUserClick ?? (()=>router.push("/?tab=profile"));
  const implicit = path.startsWith("/collections/")?"collections":path.startsWith("/developers/")?"stats":path.startsWith("/modules/")?"search":"";
  function tabKind(tab:Tab){
    if(/стат|stats|лидер|автор|author/i.test(tab.label))return "stats";
    if(/коллек|collection/i.test(tab.label))return "collections";
    return "search";
  }
  const visible = tabs.map(tab=>({...tab,kind:tabKind(tab)}));
  const selected = active>=0?active:visible.findIndex(tab=>tab.kind===implicit);
  return <header className="v-header">
    <div className="v-brand-block">
      {backHref && <Link data-page-back className="v-icon v-glass" href={backHref} prefetch={false} aria-label={en?"Back":"Назад"}><ArrowLeftIcon size={20}/></Link>}
      <Wordmark onExplore={onExplore}/>
    </div>
    {visible.length>0&&<nav className="v-dock v-glass" aria-label={en?"Navigation":"Навигация"}>
      <Optic frost={6}/>
      <Liquid index={profile?visible.length:selected}/>
      {visible.map((tab,i)=>{
        const Icon=tab.kind==="search"?SquaresFourIcon:tab.kind==="stats"?ChartBarIcon:FolderSimpleIcon;
        const content=<><Icon weight={selected===i?"fill":"regular"} size={21}/><span>{tab.label}</span></>;
        const common={className:"v-tab","aria-current":selected===i?"page" as const:undefined};
        return tab.href && !tab.onClick ? <Link key={tab.kind+i} {...common} prefetch={false} href={tab.href}>{content}</Link>
          :<button key={tab.kind+i} type="button" {...common} onClick={tab.onClick}>{content}</button>;
      })}
      {user&&<button type="button" className="v-tab mobile-profile" aria-current={profile?"page":undefined} onClick={openProfile}>
        <UserCircleIcon size={22} weight={profile?"fill":"regular"}/><span>{en?"Profile":"Профиль"}</span>
      </button>}
      <div className="dock-language"><Language lang={lang} compact/></div>
    </nav>}
    <div className="v-tools">
      {user&&<Inbox lang={lang}/>}
      <Studio lang={lang}/>
      <Language lang={lang}/>
      {user ? <button className="v-profile" type="button" title={user.display_name}
        aria-pressed={!!profile} aria-label={en?"Open profile":"Открыть профиль"} onClick={openProfile}>
        <UserAvatar size={40} user={user} className="v-avatar"/>
      </button>:visible.length>0?<Link href="/login" className="v-action ghost">{en?"Sign in":"Войти"}</Link>:null}
    </div>
  </header>
}
