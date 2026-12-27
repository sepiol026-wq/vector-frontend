"use client";
import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import {
  ArrowRightIcon, ArrowsClockwiseIcon, CheckCircleIcon, CodeIcon, CopyIcon,
  FolderSimpleIcon, GithubLogoIcon, GlobeIcon, MagnifyingGlassIcon, PlusIcon, SealCheckIcon,
  SignOutIcon, ThumbsDownIcon, ThumbsUpIcon, XIcon
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { json, pathFor, platformLabel, prettyName, type Collection, type CollectionInput, type Profile, type Tab } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";
import { CollectionCard } from "./CollectionCard";
import { CollectionEditor } from "./CollectionEditor";
import { ScenePicker } from "./Scenes";
import { Appearance } from "./Appearance";
import { UserAvatar } from "./UserAvatar";
import { ModuleBanner } from "./ModuleBanner";
import { ScanQuota } from "./ScanQuota";
import { Liquid } from "./Liquid";
import { ModalPresence } from "./ModalPresence";
import { NativeSettings } from "./NativeSettings";
import { isMiniApp } from "./MiniAppAuth";

type Developer={
  author:string;display_name:string;module_count:number;likes:number;dislikes:number;is_official_developer:boolean;
};
type Props={
  tab:Exclude<Tab,"search">;lang:Lang;profile:Profile;onProfile:(value:Profile)=>void;
  onSearch:()=>void;onLibrary:()=>void;
};

function Failure({lang,retry}:{lang:Lang;retry:()=>void}) {
  return <div className="no-items" role="alert">
    <p>{lang==="ru"?"Не удалось загрузить данные":"Could not load data"}</p>
    <button className="v-action ghost" onClick={retry}><ArrowsClockwiseIcon size={18}/>{lang==="ru"?"Ещё раз":"Try again"}</button>
  </div>;
}

function Library({lang,onSearch}:Pick<Props,"lang"|"onSearch">) {
  const en=lang==="en";
  const [mine,setMine]=useState(true);
  const [open,setOpen]=useState(false);
  const [items,setItems]=useState<Collection[]|null>(null);
  const [error,setError]=useState(false);
  const [page,setPage]=useState(1);
  const [more,setMore]=useState(false);
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const again=()=>setRefresh(x=>x+1);
  useEffect(()=>{
    window.addEventListener("vector-collections",again);
    return ()=>window.removeEventListener("vector-collections",again);
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    setBusy(true);
    setError(false);
    json<{collections:Collection[]}>(mine?"/api/collections/user/me":"/api/collections?limit=30&page="+page,{signal:controller.signal})
      .then(({collections})=>{
        if(controller.signal.aborted)return;
        setItems(old=>page===1?collections:Array.from(new Map([...(old??[]),...collections].map(c=>[c.slug,c])).values()));
        setMore(!mine&&collections.length===30);
      }).catch(()=>{if(!controller.signal.aborted)setError(true)})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false)});
    return ()=>controller.abort();
  },[mine,page,refresh]);
  function choose(next:boolean){
    if(mine===next)return;
    setMine(next);setPage(1);setItems(null);setMore(false);
  }
  async function create(data:CollectionInput) {
    await json("/api/collections",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
      .catch(()=>{throw new Error(en?"Could not create collection":"Не удалось создать коллекцию")});
    choose(true);
    setOpen(false);
    toast.success(en?"Collection created":"Коллекция создана");
    window.dispatchEvent(new Event("vector-collections"));
  }
  const heading=en?"New collection":"Новая коллекция";
  return <>
    <div className="personal-title"><h1>{en?"Collections":"Коллекции"}</h1></div>
    <div className="feed-head library-head">
      <div className="feed-orders">
        <Liquid index={mine?0:1}/>
        <button type="button" onClick={()=>choose(true)} aria-pressed={mine}><FolderSimpleIcon size={19}/>{en?"Mine":"Мои"}</button>
        <button type="button" onClick={()=>choose(false)} aria-pressed={!mine}><GlobeIcon size={19}/>{en?"Public":"Публичные"}</button>
      </div>
      {(!!items?.length||!mine)&&<button className="v-action primary" aria-label={heading} onClick={()=>setOpen(true)}><PlusIcon size={20}/><span>{heading}</span></button>}
    </div>
    {!items&&!error?<div className="personal-wait v-skeleton"/>:items?.length?<div className="folders">{items.map(c=><CollectionCard key={c.slug} lang={lang} collection={c}/>)}</div>:
      !error&&<div className="no-items empty-library v-pane">
        <span className="folder-glyph" aria-hidden="true"><i/><i/></span>
        <h2>{mine?(en?"Your first collection":"Первая коллекция"):(en?"No public collections yet":"Публичных коллекций пока нет")}</h2>
        <p>{mine?(en?"Keep your favourite modules together. Save from any module using the bookmark.":"Собери нужные модули в одном месте. Добавляй их по значку закладки на карточке."):(en?"Make your collection public to share it here.":"Открой доступ к своей коллекции, чтобы она появилась здесь.")}</p>
        <button className="v-action primary" onClick={()=>setOpen(true)}><PlusIcon size={20}/>{heading}</button>
        <button className="v-text-link" onClick={onSearch}>{en?"Browse modules":"Перейти в каталог"}<ArrowRightIcon size={16}/></button>
      </div>}
    {error?<Failure lang={lang} retry={again}/>:more&&<button className="v-action ghost more-folders" onClick={()=>setPage(p=>p+1)} disabled={busy}>{en?"Show more":"Показать ещё"}</button>}
    <ModalPresence open={open} onClose={()=>setOpen(false)} label={heading}>
      <CollectionEditor lang={lang} onSave={create} initial={{privacy:"private"}} onClose={()=>setOpen(false)}/>
    </ModalPresence>
  </>;
}

function Ranking({lang}:{lang:Lang}) {
  const en=lang==="en";
  const [data,setData]=useState<Developer[]|null>(null);
  const [filter,setFilter]=useState("");
  const [error,setError]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [byModules,setByModules]=useState(false);
  const [limit,setLimit]=useState(30);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    json<Developer[]>("/api/devstats",{signal:controller.signal}).then(setData)
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[refresh]);
  const ranking=useMemo(()=>{
    const sorted=(data??[]).slice().sort((a,b)=>{
      const mod=b.module_count-a.module_count;
      const score=b.likes-b.dislikes-a.likes+a.dislikes;
      return (byModules?mod||score:score||mod)||a.author.localeCompare(b.author);
    });
    const text=filter.toLowerCase().trim().replace(/^@/,"");
    return sorted.map((dev,i)=>({...dev,rank:i+1}))
      .filter(dev=>!text||[dev.author,dev.display_name].some(name=>name?.toLowerCase().includes(text)));
  },[filter,data,byModules]);
  const count=data?.reduce((acc,d)=>acc+d.module_count,0);
  const searchLabel=en?"Find an author":"Найти автора";
  return <>
    <div className="personal-title">
      <h1>{en?"Developer stats":"Статистика авторов"}</h1>
      {data&&<p>{en?"Authors":"Авторов"} · {data.length} <span/>{en?"Modules":"Модулей"} · {count?.toLocaleString(en?"en-US":"ru-RU")}</p>}
    </div>
    <div className="feed-head ranking-head">
      <div className="feed-orders">
        <Liquid index={byModules?1:0}/>
        <button onClick={()=>setByModules(false)} aria-pressed={!byModules}>{en?"Rating":"По рейтингу"}</button>
        <button onClick={()=>setByModules(true)} aria-pressed={byModules}>{en?"Modules":"По модулям"}</button>
      </div>
      <label className="author-query"><MagnifyingGlassIcon size={20}/><input aria-label={searchLabel} placeholder={searchLabel} type="search" value={filter} onChange={event=>setFilter(event.target.value)}/></label>
    </div>
    {error?<Failure lang={lang} retry={()=>setRefresh(x=>x+1)}/>:!data?<div className="personal-wait v-skeleton"/>:
      ranking.length?<div className="ranking v-pane">
        <div className="ranking-row labels"><span>#</span><span>{en?"Author":"Автор"}</span><span>{en?"Modules":"Модули"}</span><span>{en?"Votes":"Оценки"}</span><span>{en?"Rating":"Рейтинг"}</span></div>
        {ranking.slice(0,limit).map(d=>{
          const score=d.likes-d.dislikes;
          const name=d.display_name||d.author;
          return <Link className="ranking-row" href={"/developers/"+encodeURIComponent(d.author)} prefetch={false} key={d.author}>
            <span className="rank" data-place={d.rank}>{d.rank}</span>
            <span className="rank-who"><UserAvatar size={38} user={{display_name:name.replace(/^@/,"")}}/>
              <span><b>{name}</b><small>{d.author}</small></span>{d.is_official_developer&&<SealCheckIcon size={17} weight="fill"/>}
            </span>
            <span>{d.module_count}</span>
            <span className="rank-votes"><span><ThumbsUpIcon size={17}/>{d.likes}</span><span><ThumbsDownIcon size={17}/>{d.dislikes}</span></span>
            <strong data-sign={Math.sign(score)}>{score>0?"+":""}{score}</strong>
          </Link>;
        })}
        {ranking.length>limit&&<button className="v-action ghost" onClick={()=>setLimit(n=>n+50)}>{en?"Show more":"Показать ещё"}</button>}
      </div>:<div className="no-items"><h2>{en?"No authors found":"Авторы не найдены"}</h2></div>}
  </>;
}

function Account({lang,profile,onProfile,onSearch,onLibrary}:Props){
  const en=lang==="en";
  const [confirm,setConfirm]=useState<"logout"|"github"|null>(null);
  const [busy,setBusy]=useState(false);
  const [mini,setMini]=useState(false);
  const {user,ratings}=profile;
  useEffect(()=>{
    const sync=()=>setMini(isMiniApp());
    sync();
    window.addEventListener("vector-native",sync);
    return ()=>window.removeEventListener("vector-native",sync);
  },[]);
  useEffect(()=>{
    let active=true;
    let pending=false;
    const refresh=()=>{
      if(pending||document.visibilityState==="hidden")return;
      pending=true;
      json<Profile>("/api/me").then(next=>{if(active)onProfile(next)}).catch(()=>{})
        .finally(()=>{pending=false});
    };
    const visible=()=>{if(document.visibilityState==="visible")refresh()};
    document.addEventListener("visibilitychange",visible);
    window.addEventListener("focus",refresh);
    window.addEventListener("vector-native",refresh);
    return ()=>{
      active=false;
      document.removeEventListener("visibilitychange",visible);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("vector-native",refresh);
    };
  },[onProfile]);
  async function copy(){
    try{await navigator.clipboard.writeText(user.telegram_id);toast.success(en?"ID copied":"ID скопирован")}
    catch{toast.error(en?"Could not copy ID":"Не удалось скопировать ID")}
  }
  async function proceed(){
    setBusy(true);
    try{
      if(confirm==="logout"){
        const res=await fetch("/api/auth/logout",{method:"POST"});
        if(!res.ok)throw new Error();
        location.replace("/login");
      }else{
        await json("/api/auth/github",{method:"DELETE"});
        onProfile(await json<Profile>("/api/me"));
        toast.success(en?"GitHub unlinked":"GitHub отвязан");
      }
      setConfirm(null);
    }catch{toast.error(en?"Try again later":"Попробуй ещё раз позже")}
    finally{setBusy(false)}
  }
  const modalTitle=confirm==="github"?(en?"Unlink GitHub?":"Отвязать GitHub?"):(en?"Log out?":"Выйти из аккаунта?");
  return <>
    <div className="personal-title"><h1>{en?"Profile":"Профиль"}</h1></div>
    <div className="account-grid">
      <div className="account-settings">
        <section className="v-pane">
          <div className="account-identity">
            <UserAvatar size={66} user={user} className="v-avatar"/>
            <div><h2>{user.display_name}</h2><p>{user.username?"@"+user.username:"Telegram"}</p></div>
          </div>
          <div className="account-id">Telegram ID<button onClick={()=>void copy()}>{user.telegram_id}<CopyIcon size={18}/></button></div>
          <ScanQuota quota={profile.security_quota} lang={lang}/>
        </section>
        <section className="v-pane">
          <h2><GithubLogoIcon weight="fill" size={23}/>GitHub</h2>
          {profile.github_verified?<>
            <div className="connection-row"><CheckCircleIcon size={20} weight="fill"/>@{profile.github_username}
              <button onClick={()=>setConfirm("github")}>{en?"Unlink":"Отвязать"}</button></div>
            <Link href="/dev" className="v-action ghost"><CodeIcon size={20}/>{en?"Developer panel":"Панель разработчика"}</Link>
          </>:<>
            <p>{en?"Verify your account to manage your modules.":"Подтверди аккаунт для управления модулями."}</p>
            <a className="v-action ghost" href="/api/auth/github?return_url=%2F%3Ftab%3Dprofile" target="_blank" rel="noreferrer">{en?"Link GitHub":"Привязать GitHub"}<ArrowRightIcon size={18}/></a>
          </>}
        </section>
        {!mini&&<button type="button" className="v-text-link logout" onClick={()=>setConfirm("logout")}><SignOutIcon size={20}/>{en?"Log out":"Выйти из аккаунта"}</button>}
      </div>
      <div className="account-activity">
        <section className="v-pane account-theme">
          <h2>{en?"Scenery":"Пейзаж"}</h2>
          <ScenePicker lang={lang}/>
          <Appearance lang={lang}/>
        </section>
        <NativeSettings lang={lang}/>
        <button className="v-pane library-shortcut" onClick={onLibrary}><FolderSimpleIcon size={22} weight="duotone"/>{en?"My collections":"Мои коллекции"}<ArrowRightIcon size={20}/></button>
        <section className="v-pane my-ratings">
          <h2>{en?"My ratings":"Мои оценки"}<span>{ratings.length}</span></h2>
          {ratings.length?ratings.map(({module:item,action})=>
            <Link key={pathFor(item)} prefetch={false} href={pathFor(item)} className="rated-item" data-action={action}>
              <ModuleBanner src={item.banner} alt={item.name} context={item.description}/>
              <div><b>{prettyName(item)}</b><small>{platformLabel(item.platform)} · {item.developer}</small></div>
              {action==="like"?<ThumbsUpIcon size={21} weight="fill" aria-label={en?"Liked":"Нравится"}/>:<ThumbsDownIcon size={21} weight="fill" aria-label={en?"Disliked":"Не нравится"}/>}
            </Link>):<>
              <p>{en?"Rate modules in the catalog to personalise your feed.":"Оцени модули в каталоге, чтобы настроить рекомендации под себя."}</p>
              <button className="v-text-link" onClick={onSearch}>{en?"Browse modules":"Перейти в каталог"}<ArrowRightIcon size={16}/></button>
            </>}
        </section>
      </div>
    </div>
    <ModalPresence open={!!confirm} onClose={()=>setConfirm(null)} busy={busy} label={modalTitle}>
      <div><h2>{modalTitle}</h2>
        {confirm==="github"&&<p>{en?"You will lose access to the developer panel until you reconnect GitHub.":"Для доступа к панели разработчика понадобится заново подтвердить GitHub."}</p>}
        <div className="vector-actions">
          <button type="button" onClick={()=>setConfirm(null)} disabled={busy}><XIcon size={14}/> {en?"Cancel":"Отмена"}</button>
          <button type="button" className="vector-action-danger" onClick={()=>void proceed()} disabled={busy}>{confirm==="github"?(en?"Unlink":"Отвязать"):(en?"Log out":"Выйти")}</button>
        </div>
      </div>
    </ModalPresence>
  </>;
}

export function Personal(props:Props){
  return props.tab==="stats"?<Ranking lang={props.lang}/>:props.tab==="collections"?<Library {...props}/>:<Account {...props}/>;
}
