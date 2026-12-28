"use client";

import { useState, useRef, useEffect, useCallback, useMemo, type RefObject } from "react";
import {
  ArrowRightIcon, ArrowUpIcon, ClockCounterClockwiseIcon, FireIcon, GameControllerIcon,
  ListBulletsIcon, MagnifyingGlassIcon, MusicNotesIcon, ShuffleIcon, SparkleIcon, SquaresFourIcon,
  TranslateIcon, XIcon, ShieldCheckIcon, BrainIcon, ArrowsClockwiseIcon, StackIcon
} from "@phosphor-icons/react";
import { asTab, json, parseFilters, trackVisit, type Card, type CatalogPage, type CatalogOrder, type Filters, type Developer, type Collection, type Profile, type Scope, type Tab } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";
import { NavBar } from "./NavBar";
import { Liquid } from "./Liquid";
import { Optic } from "./Optic";
import { Landscape } from "./Scenes";
import { CatalogCard, LoadingCards } from "./CatalogCard";
import { QuickView } from "./QuickView";
import { hideKeyboard } from "@/lib/tactile";
import { useCatalog } from "./useCatalog";
import { VectorSelect } from "./PrivacySelect";
import "./catalog.css";

import { toast } from "sonner";
import { RepositorySubmit } from "./RepositorySubmit";
import { Personal } from "./Personal";
import { miniAppInitData, miniAppStartParam } from "./MiniAppAuth";

const categories=[
  {ru:"Музыка",en:"Music",icon:MusicNotesIcon},
  {ru:"Нейросети",en:"AI",icon:BrainIcon},
  {ru:"Игры",en:"Games",icon:GameControllerIcon},
  {ru:"Перевод",en:"Translation",icon:TranslateIcon},
  {ru:"Модерация",en:"Moderation",icon:ShieldCheckIcon},
];
const orderOptions=[
  {value:"personal",ru:"Для тебя",en:"For you",icon:SparkleIcon},
  {value:"popular",ru:"Популярные",en:"Popular",icon:FireIcon},
  {value:"new",ru:"Новинки",en:"New",icon:ClockCounterClockwiseIcon},
] as const;
const initial:Filters={q:"",tag:"",order:"personal",scope:"all"};

type Props={
  initialProfile:Profile;initialLang:Lang;filters:Filters;first:CatalogPage|null;
  initialTab:Tab;seed:string;initialLibrary:Collection[]|null;initialRanking:Developer[]|null;
};

function writeLocation(tab:Tab,filters:Filters,push=false) {
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({
    tab:tab==="search"?"":tab, q:filters.q, platform:filters.scope==="all"?"":filters.scope,
    sort:filters.order==="personal"?"":filters.order,tag:filters.tag,
  })) {
    if(!value)url.searchParams.delete(key);
    else url.searchParams.set(key,value);
  }
  if(url.href===location.href)return;
  if(push)history.pushState({vectorTab:true},"",url);
  else history.replaceState(null,"",url);
}

type ComposerProps={
  filters:Filters;lang:Lang;busy:boolean;input:RefObject<HTMLInputElement|null>;
  patch:(part:Partial<Filters>)=>void;submit:()=>void;count:number;authors:number;showStats:()=>void;
};
function Composer({filters,lang,busy,input,patch,submit,count,authors,showStats}:ComposerProps){
  const en=lang==="en";
  const {q,scope,tag}=filters;
  const title=en?"Search modules":"Искать модули";
  const platforms=en?"All platforms":"Все платформы";
  const platformOptions=[
    {value:"all" as Scope,title:platforms,detail:en?"Heroku and Hotaru":"Heroku и Hotaru"},
    {value:"heroku" as Scope,title:"Heroku",detail:en?"Heroku userbot modules":"Модули для Heroku"},
    {value:"hotaru" as Scope,title:"Hotaru",detail:en?"Hotaru modules":"Модули для Hotaru"},
  ];
  const change=(value:string)=>patch({q:value,tag:""});
  return <section className="composer" aria-label={title}>
    {!!count&&<button type="button" className="catalog-census" onClick={showStats}>
      <span>{count.toLocaleString(en?"en-US":"ru-RU")} {en?"modules":({one:"модуль",few:"модуля",other:"модулей",many:"модулей",two:"модуля",zero:"модулей"})[new Intl.PluralRules("ru").select(count)]}</span>
      <i/>{authors} {en?"authors":"авторов"} <ArrowRightIcon size={15}/>
    </button>}
    <h1>{en?"Find a ":"Найди "}<span>{en?"module":"модуль"}</span></h1>
    <form className="query v-glass" role="search" data-busy={!!q&&busy}
      onSubmit={event=>{event.preventDefault();submit()}}>
      <Optic frost={8} radius={42}/>
      <MagnifyingGlassIcon className="query-icon" size={25} weight="bold"/>
      <input type="search" maxLength={500} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
        ref={input} placeholder={en?"Search by name or task":"Название или задача"}
        value={tag?"#"+tag:q} onChange={event=>change(event.currentTarget.value)}
        onKeyDown={event=>{
          if(event.key!=="Escape")return;
          event.preventDefault();
          if(q||tag)change("");
          else input.current?.blur();
        }}
        aria-label={title} aria-controls="vector-results" enterKeyHint="search"/>
      {q||tag?<button type="button" className="v-icon clear-query" aria-label={en?"Clear search":"Очистить поиск"}
        onClick={()=>{change("");input.current?.focus()}}><XIcon size={18}/></button>:<kbd aria-hidden="true">/</kbd>}
      <VectorSelect className={"platform-select"+(scope!=="all"?" active":"")}
        value={scope} onChange={value=>patch({scope:value})}
        label={en?"Platform":"Платформа"} options={platformOptions}
        leading={<StackIcon size={19} weight="duotone"/>}/>
      <button type="submit" className="go-query" aria-label={title}><ArrowRightIcon size={24} weight="bold"/></button>
    </form>
    <div className="suggestions" role="group" aria-label={en?"Topics":"Темы"}>
      {categories.map(category=>{
        const active=category[lang]===q;
        return <button type="button" key={category.en} className="suggestion" aria-pressed={active} onClick={()=>change(active?"":category[lang])}>
          <category.icon weight="duotone" size={17}/>{category[lang]}
        </button>;
      })}
    </div>
  </section>;
}

export function VectorHome({initialProfile,initialLang,filters:initialFilters,first,seed,initialTab,initialLibrary,initialRanking}:Props){
  const [profile,setProfile]=useState(initialProfile);
  useEffect(()=>{
    const en=document.documentElement.lang==="en";
    const params=new URLSearchParams(location.search);
    const failed=(e?:Event)=>{
      const taken=(e as CustomEvent)?.detail==="github_taken"||params.get("error")==="github_already_linked";
      toast.error(taken?(en?"This GitHub account is already linked.":"Этот аккаунт GitHub уже привязан."):(en?"Could not connect GitHub. Try again.":"Не удалось подключить GitHub. Попробуй ещё раз."));
    };
    if(params.get("telegram")==="linked")toast.success(en?"Browser sign-in enabled":"Вход через браузер подключён");
    if(params.get("telegram")==="conflict")toast.error(en?"This sign-in is linked to another profile.":"Этот способ входа уже привязан к другому профилю.");
    if(params.get("error"))failed();
    window.addEventListener("vector-github-error",failed);
    return ()=>window.removeEventListener("vector-github-error",failed);
  },[]);
  const [lang,setLang]=useState(initialLang);
  const [filters,setFilters]=useState(initialFilters);
  const [tab,setTab]=useState(initialTab);
  const [list,setList]=useState(false);
  const [library,setLibrary]=useState(initialLibrary);
  const [opened,setOpened]=useState<Tab[]>([initialTab]);
  const lastProfile=useRef(0);
  const count=useMemo(()=>initialRanking?.reduce((sum,d)=>sum+d.module_count,0)??0,[initialRanking]);
  const [selected,setSelected]=useState<Card|null>(null);
  const [lift,setLift]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const sentinel=useRef<HTMLButtonElement>(null);
  const scroll=useRef<Record<Tab,number>>({search:0,profile:0,collections:0,stats:0});
  const en=lang==="en";
  const search=tab==="search";
  const feed=useCatalog(filters,first,seed,search);
  const {items,loadMore,paging,hasMore,moreError,loading}=feed;
  const query=filters.q.trim()||filters.tag;
  const index=items.findIndex(i=>i.id===selected?.id);
  const actions=useMemo(()=>new Map(profile.ratings.map(({module:item,action})=>
    [item.platform+"/"+item.source_owner+"/"+item.name,action])),[profile.ratings]);
  const open=useCallback((item:Card)=>{
    setSelected(item);
    trackVisit(item);
  },[]);
  const patch=useCallback((value:Partial<Filters>)=>{
    const next={...filters,...value};
    setFilters(next);
    writeLocation(tab,next);
  },[filters,tab]);

  function navigate(next:Tab,reset=false) {
    if(next===tab&&!reset){window.scrollTo({top:0,behavior:"instant"});return}
    scroll.current[tab]=window.scrollY;
    if(reset){setFilters(initial);scroll.current.search=0}
    setTab(next);
    setSelected(null);
    writeLocation(next,reset?initial:filters,true);
    requestAnimationFrame(()=>window.scrollTo({top:scroll.current[next],behavior:"instant"}));
  }

  useEffect(()=>{
    try{setList(localStorage.getItem("vector_list")==="1")}catch{}
    const onProfile=(event:Event)=>setProfile((event as CustomEvent<Profile>).detail);
    const language=(event:Event)=>setLang((event as CustomEvent<Lang>).detail);
    const back=()=>{
      const params=new URLSearchParams(location.search);
      setTab(asTab(params.get("tab")));
      setFilters(parseFilters(params));
      setSelected(null);
    };
    const position=()=>setLift(window.scrollY>650);
    position();
    window.addEventListener("scroll",position,{passive:true});
    window.addEventListener("vector-profile-updated",onProfile);
    window.addEventListener("vector-lang-change",language);
    window.addEventListener("popstate",back);
    return ()=>{
      window.removeEventListener("popstate",back);
      window.removeEventListener("scroll",position);
      window.removeEventListener("vector-profile-updated",onProfile);
      window.removeEventListener("vector-lang-change",language);
    };
  },[]);

  const tabRef=useRef(tab);
  tabRef.current=tab;
  useEffect(()=>{
    let cancelled=false;
    const timers:number[]=[];
    const handle=()=>{
      if(cancelled)return true;
      const start=miniAppStartParam();
      if(!/^github(?:_profile|_failed|_taken)?$/i.test(start))return false;
      const raw=miniAppInitData();
      let launch="";
      try{const p=new URLSearchParams(raw);launch=(p.get("auth_date")||"")+":"+(p.get("hash")||"");}catch{}
      const key=start+":"+launch;
      try{
        if(sessionStorage.getItem("vector_start_param")===key)return true;
        sessionStorage.setItem("vector_start_param",key);
      }catch{}
      if(start==="github_failed"||start==="github_taken")window.dispatchEvent(new CustomEvent("vector-github-error",{detail:start}));
      if(tabRef.current!=="profile"){
        setFilters(initial);
        scroll.current.search=0;
        setTab("profile");
        setSelected(null);
        writeLocation("profile",initial,true);
        requestAnimationFrame(()=>window.scrollTo({top:0,behavior:"instant"}));
      }
      return true;
    };
    if(handle())return;
    const stop=()=>{
      window.removeEventListener("vector-native",retry);
      for(const timer of timers)clearTimeout(timer);
    };
    const retry=()=>{if(handle())stop()};
    window.addEventListener("vector-native",retry);
    for(const ms of [120,400,900,1800,3200])timers.push(window.setTimeout(retry,ms));
    return ()=>{cancelled=true;stop()};
  },[]);
  useEffect(()=>{
    if(!opened.includes(tab))setOpened(prev=>[...prev,tab]);
    if(tab!=="profile"||Date.now()-lastProfile.current<25000)return;
    const controller=new AbortController();
    json<Profile>("/api/me",{signal:controller.signal}).then(p=>{lastProfile.current=Date.now();setProfile(p)}).catch(()=>{});
    return ()=>controller.abort();
  },[tab]);

  useEffect(()=>{
    window.dispatchEvent(new Event("vector-navigation"));
    function back(event:Event){
      if(tab==="search"){
        if(filters.q||filters.tag){event.preventDefault();setFilters(initial);writeLocation("search",initial);input.current?.blur()}
        return;
      }
      event.preventDefault();
      if(history.state?.vectorTab)history.back();
      else {
        writeLocation("search",filters);
        setTab("search");
        requestAnimationFrame(()=>window.scrollTo({top:scroll.current.search,behavior:"instant"}));
      }
    }
    window.addEventListener("vector-back",back);
    return ()=>window.removeEventListener("vector-back",back);
  },[tab,filters]);

  useEffect(()=>{
    function key(event:KeyboardEvent) {
      if((event.target as Element)?.closest?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open]"))return;
      if((event.key==="/"&&!event.altKey&&!event.ctrlKey&&!event.metaKey)||((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k")){
        event.preventDefault();
        if(!search)navigate("search");
        requestAnimationFrame(()=>{
          window.scrollTo({top:0,behavior:"instant"});
          input.current?.focus({preventScroll:true});
          input.current?.select();
        });
      }
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });

  useEffect(()=>{
    if(!search||!hasMore||paging||moreError||!sentinel.current||selected||loading||!window.IntersectionObserver)return;
    const observer=new IntersectionObserver(([entry])=>{if(entry?.isIntersecting)void loadMore()},{rootMargin:"400px 0px"});
    observer.observe(sentinel.current);
    return ()=>observer.disconnect();
  },[search,hasMore,loadMore,paging,moreError,loading,selected]);

  function changeView(next:boolean){
    setList(next);
    try{localStorage.setItem("vector_list",next?"1":"0")}catch{}
  }
  const go=()=>{
    if(!query){input.current?.focus();return}
    input.current?.blur();
    hideKeyboard();
    if(items.length===1&&!loading)open(items[0]!);
    else {
      document.getElementById("feed-head")?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
    }
  };
  const nav=[
    {label:en?"Catalog":"Каталог",active:search,onClick:()=>navigate("search")},
    {label:en?"Collections":"Коллекции",active:tab==="collections",onClick:()=>navigate("collections")},
    {label:en?"Stats":"Статистика",active:tab==="stats",onClick:()=>navigate("stats")},
  ];
  const shuffle=en?"Shuffle recommendations":"Обновить рекомендации";
  const view=en?"Card view":"Вид карточек";
  const reset=()=>navigate("search",true);
  return <>
    <Landscape atlas/>
    <NavBar user={profile.user} tabs={nav} lang={lang} onUserClick={()=>navigate("profile")} profile={tab==="profile"} onExplore={reset}/>
    <main className="v-page workspace" data-tab={tab}>
      {(["collections","stats","profile"] as const).map(name=>tab===name||opened.includes(name)?
        <div className="cached-tab" key={name} hidden={tab!==name}>
        <Personal active={tab===name} tab={name} lang={lang} profile={profile} onProfile={setProfile} onSearch={()=>navigate("search")} onLibrary={()=>navigate("collections")}
        library={library} setLibrary={setLibrary} ranking={initialRanking}/></div>:null)}
      <div hidden={!search} className="discovery">
          <Composer count={count} authors={initialRanking?.length??0} showStats={()=>navigate("stats")} filters={filters} busy={loading} lang={lang} input={input} patch={patch} submit={go}/>
          <div className="feed-head" id="feed-head">
            {!query?<div className="feed-orders" role="group" aria-label={en?"Sort by":"Сортировка"}>
              <Liquid index={orderOptions.findIndex(o=>o.value===filters.order)}/>
              {orderOptions.map(o=><button type="button" key={o.value} aria-pressed={filters.order===o.value}
                onClick={()=>patch({order:o.value as CatalogOrder})}>
                <o.icon size={19} weight={filters.order===o.value?"fill":"regular"}/>{o[lang]}
              </button>)}
            </div>:<h2 className="match-heading">{filters.tag?"#"+filters.tag:en?"Search results":"Результаты поиска"}
              {!loading&&!feed.error&&<span>{feed.total??items.length}</span>}</h2>}
            <div className="feed-tools">
              {filters.order==="personal"&&!query&&<button type="button" className="v-icon shuffle" title={shuffle} aria-label={shuffle} onClick={feed.shuffle} disabled={loading}><ShuffleIcon size={21}/></button>}
              <div role="group" aria-label={view} className="view-switch">
                <button type="button" onClick={()=>changeView(false)} aria-pressed={!list} aria-label={en?"Grid":"Сетка"}><SquaresFourIcon size={20} weight="fill"/></button>
                <button type="button" onClick={()=>changeView(true)} aria-pressed={list} aria-label={en?"List":"Список"}><ListBulletsIcon size={21} weight="bold"/></button>
              </div>
            </div>
          </div>
          <div role="status" className="v-sr" aria-live="polite">
            {loading?(en?"Searching":"Идёт поиск"):(en?"Modules shown":"Модулей на экране")+" "+items.length}
          </div>
          <section aria-label={en?"Modules":"Модули"} aria-busy={loading} id="vector-results" className={"tiles"+(list?" list":"")}>
            {items.map((item,i)=><CatalogCard key={item.id} item={item} lang={lang} priority={i<4} onOpen={open}
              userAction={actions.get(item.platform+"/"+item.source_owner+"/"+item.name)}/>)}
            {!items.length&&loading&&<LoadingCards/>}
          </section>
          {feed.error?<div className="no-items" role="alert">
            <h2>{en?"Could not load modules":"Не удалось загрузить модули"}</h2>
            <button type="button" onClick={feed.refresh} className="v-action ghost"><ArrowsClockwiseIcon size={18}/>{en?"Try again":"Попробовать снова"}</button>
          </div>:!items.length&&!loading?<div className="no-items">
            <MagnifyingGlassIcon size={34} weight="duotone"/>
            <h2>{en?"No matches yet":"Ничего не нашлось"}</h2>
            <p>{en?"Try a shorter query or change the platform.":"Сократи запрос или смени платформу."}</p>
            <button type="button" className="v-action ghost" onClick={reset}>{en?"Reset filters":"Сбросить фильтры"}</button>
          </div>:null}
          {hasMore&&<div className="feed-end">
            <button className="v-action ghost" ref={sentinel} onClick={()=>void loadMore()} disabled={paging}>
              {moreError?(en?"Try again":"Попробовать снова"):paging?(en?"Loading…":"Загрузка…"):(en?"Show more":"Показать ещё")}
            </button>
          </div>}
          <div className="contribute"><RepositorySubmit lang={lang}/></div>
          <QuickView item={selected} lang={lang} close={()=>setSelected(null)} position={index} size={items.length}
            previous={index>0?()=>open(items[index-1]!):undefined}
            next={index>=0&&index+1<items.length?()=>open(items[index+1]!):undefined}/>
      </div>
    </main>
    {lift&&<button type="button" className="v-icon v-glass scroll-top" aria-label={en?"Back to top":"Наверх"}
      onClick={()=>window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"})}><ArrowUpIcon size={21} weight="bold"/></button>}
  </>;
}
