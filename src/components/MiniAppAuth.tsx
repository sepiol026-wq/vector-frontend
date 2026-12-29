"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { haptic, openExternal, option, requestFile, supported, telegram, type TelegramApp } from "@/lib/tactile";

type MiniAppSession={ok:boolean;changed?:boolean};
let pending: { data:string; job:Promise<MiniAppSession> } | null = null;
let sdk: Promise<TelegramApp|undefined> | undefined;
let memoryInitData = "";
const INIT_STORAGE_KEY = "vector_tg_initdata";
const MINIAPP_STORAGE_KEY = "vector_miniapp";

function readStored(key: string) {
  try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; }
}
function writeStored(key: string, value: string) {
  try { sessionStorage.setItem(key, value); } catch {}
}
function urlParams() {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const search = new URLSearchParams(location.search);
  return { hash, search };
}

/** Keeps the signed launch payload alive when Telegram drops the hash on navigation or a redirect. */
export function miniAppInitData() {
  const live = telegram()?.initData;
  if (live) {
    memoryInitData = live;
    writeStored(INIT_STORAGE_KEY, live);
    writeStored(MINIAPP_STORAGE_KEY, "1");
    return live;
  }
  const { hash, search } = urlParams();
  const fromUrl = hash.get("tgWebAppData") || search.get("tgWebAppData");
  if (fromUrl) {
    memoryInitData = fromUrl;
    writeStored(INIT_STORAGE_KEY, fromUrl);
    writeStored(MINIAPP_STORAGE_KEY, "1");
    return fromUrl;
  }
  const cached = memoryInitData || readStored(INIT_STORAGE_KEY);
  if (cached) {
    memoryInitData = cached;
    writeStored(MINIAPP_STORAGE_KEY, "1");
  }
  return cached;
}

export function miniAppStartParam() {
  const { hash, search } = urlParams();
  const direct = hash.get("tgWebAppStartParam") || search.get("tgWebAppStartParam") || search.get("startapp") || search.get("start_param");
  if (direct) return direct;
  const app = telegram() as (TelegramApp & { initDataUnsafe?: { start_param?: string } }) | undefined;
  if (app?.initDataUnsafe?.start_param) return app.initDataUnsafe.start_param;
  const raw = miniAppInitData();
  if (raw) {
    try { return new URLSearchParams(raw).get("start_param") ?? ""; } catch {}
  }
  return "";
}

export function isMiniApp() {
  if (miniAppInitData()) return true;
  if (readStored(MINIAPP_STORAGE_KEY) === "1") return true;
  try {
    return Boolean((window as Window & { Telegram?: { WebView?: unknown } }).Telegram?.WebView);
  } catch { return false; }
}

function restoreTelegramInitData(app: TelegramApp | undefined) {
  if (!app) return app;
  const raw = miniAppInitData();
  if (!raw) return app;
  if (!app.initData) {
    try { app.initData = raw; } catch {}
  }
  const params = new URLSearchParams(raw);
  const unsafe = app as TelegramApp & { initDataUnsafe?: Record<string, unknown> };
  unsafe.initDataUnsafe ??= {};
  if (!unsafe.initDataUnsafe.start_param) {
    const start = params.get("start_param");
    if (start) unsafe.initDataUnsafe.start_param = start;
  }
  if (!unsafe.initDataUnsafe.user) {
    const user = params.get("user");
    if (user) { try { unsafe.initDataUnsafe.user = JSON.parse(user); } catch {} }
  }
  if (!unsafe.initDataUnsafe.auth_date) {
    const authDate = Number(params.get("auth_date"));
    if (authDate) unsafe.initDataUnsafe.auth_date = authDate;
  }
  if (!unsafe.initDataUnsafe.hash) {
    const hash = params.get("hash");
    if (hash) unsafe.initDataUnsafe.hash = hash;
  }
  return app;
}

async function loadSDK() {
  if (!isMiniApp()) return undefined;
  const present = telegram();
  if (present) return restoreTelegramInitData(present);
  sdk ??= new Promise<TelegramApp|undefined>(resolve=>{
    const script = document.createElement("script");
    script.async=true;
    script.src="https://telegram.org/js/telegram-web-app.js";
    let settled=false;
    const done=()=>{
      if (settled) return;
      settled=true;
      clearTimeout(timer);
      resolve(restoreTelegramInitData(telegram()));
    };
    const timer=setTimeout(done,6000);
    script.onload=done;
    script.onerror=done;
    document.head.appendChild(script);
  }).then(app=>{
    if (!app) sdk = undefined;
    return app;
  });
  return sdk;
}

function syncMiniAppSession(initData:string):Promise<MiniAppSession> {
  if(!initData)return Promise.resolve({ok:false});
  if(pending?.data===initData)return pending.job;
  // Serialize cookie responses if Telegram changes account while a request is in flight.
  const before=pending?.job;
  const job=(async()=>{
    await before?.catch(()=>{});
    if(miniAppInitData()!==initData)return {ok:false};
    const response=await fetch("/api/auth/miniapp", {
      method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin",
      cache:"no-store", body:JSON.stringify({initData}),signal:AbortSignal.timeout(9000),
    });
    if(!response.ok)throw new Error("miniapp_auth_failed");
    const data:MiniAppSession=await response.json();
    if(!data.ok)throw new Error("miniapp_auth_failed");
    return data;
  })().finally(()=>{if(pending?.job===job)pending=null});
  pending={data:initData,job};
  return job;
}

export async function bootstrapMiniAppSession():Promise<boolean> {
  if(!isMiniApp())return false;
  return (await syncMiniAppSession(miniAppInitData())).ok;
}

function startGithubAuth(href:string,app:TelegramApp,event:MouseEvent){
  event.preventDefault();
  const url=new URL(href,location.href);
  url.searchParams.set("format","json");
  const fallback=()=>{
    window.dispatchEvent(new Event("vector-github-error"));
  };
  void fetch(url.pathname+url.search,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}})
    .then(async response=>{
      const data=await response.json().catch(()=>null) as {url?:string}|null;
      if(!response.ok||!data?.url)throw new Error("github_start_failed");
      return data.url;
    })
    .then(authorizeUrl=>{
      if(app.openLink)app.openLink(authorizeUrl,{try_instant_view:false});
      else if(app.openUrl)app.openUrl(authorizeUrl);
      else window.open(authorizeUrl,"_blank","noopener,noreferrer");
    })
    .catch(fallback);
}

function tap(event:MouseEvent){
  if(!(event.target instanceof Element)||event.button!==0||event.ctrlKey||event.metaKey)return;
  const button=event.target.closest<HTMLElement>("button,a,[role=tab],[role=option]");
  if(!button||button.matches(":disabled,[aria-disabled=true],[data-no-pulse]"))return;
  if(button.matches(".v-tab,.v-language button,.scene-thumb,.feed-orders button,.suggestion,.view-switch button,[role=tab],[role=option],.v-rating button")){
    if(!button.matches('[aria-current=page],[aria-selected=true]')||button.closest(".v-rating"))haptic("select");
  }else if(button.matches(".primary,.tile-download,[download],.collection-btn-save,.vector-action-danger")){
    haptic("medium");
  }else haptic(button.matches(".v-icon,.clear-query,.cmd-copy,.modal-close")?"soft":"light");
  // A Mini App download is handled by the system sheet. Signed module links do not need cookies.
  if(button instanceof HTMLAnchorElement&&button.hasAttribute("download")&&button.dataset.filename){
    if(requestFile(button.href,button.dataset.filename)){event.preventDefault();return;}
  }
  if(button instanceof HTMLAnchorElement){
    const href=button.getAttribute("href")||"";
    let link:URL|null=null;
    try{link=href?new URL(href,location.href):null}catch{}
    const app=telegram();
    if(link&&link.origin===location.origin&&link.pathname.replace(/\/+$/,"")==="/api/auth/github"&&(app?.initData||isMiniApp())){
      event.preventDefault();
      if(app?.initData){
        startGithubAuth(href,app,event);
        return;
      }
      void loadSDK().then(loaded=>{
        const targetApp=loaded??telegram();
        if(targetApp){startGithubAuth(href,targetApp,event);return;}
        window.open(href,"_blank","noopener,noreferrer");
      });
      return;
    }
    // GitHub and other external pages cannot be opened inside the Telegram WebView.
    if(openExternal(href))event.preventDefault();
  }
}

function listenToMobile(){
  const root=document.documentElement;
  const viewport=window.visualViewport;
  let tall=viewport?.height??innerHeight;
  let timer=0;
  const sync=()=>{
    const height=viewport?.height??innerHeight;
    const active=document.activeElement?.matches("textarea,input:not([type=checkbox]):not([type=radio]),[contenteditable=true]");
    if(!active)tall=Math.max(height,innerHeight);
    const keyboard=Boolean(active&&Math.max(tall,innerHeight,telegram()?.viewportStableHeight??0)-height>120);
    root.toggleAttribute("data-keyboard",keyboard);
    root.style.setProperty("--screen-height",Math.round(height)+"px");
    const inset=keyboard?Math.max(0,innerHeight-height-(viewport?.offsetTop??0)):0;
    root.style.setProperty("--keyboard-inset",Math.round(inset)+"px");
  };
  const change=()=>{clearTimeout(timer);timer=window.setTimeout(sync,80)};
  const select=(e:Event)=>{if((e.target as Element)?.matches("select,input[type=radio]"))haptic("select")};
  sync();
  viewport?.addEventListener("resize",sync);
  viewport?.addEventListener("scroll",sync);
  window.addEventListener("resize",sync);
  document.addEventListener("focusin",change);
  document.addEventListener("focusout",change);
  document.addEventListener("click",tap,true);
  document.addEventListener("change",select,true);
  return ()=>{
    clearTimeout(timer);
    viewport?.removeEventListener("resize",sync);
    viewport?.removeEventListener("scroll",sync);
    window.removeEventListener("resize",sync);
    document.removeEventListener("focusin",change);
    document.removeEventListener("focusout",change);
    document.removeEventListener("click",tap,true);
    document.removeEventListener("change",select,true);
  };
}

function attach(app:TelegramApp,backToPage:()=>void){
  const root=document.documentElement;
  root.dataset.miniapp="true";
  root.dataset.client=app.platform||"unknown";
  const mobile=/^(ios|android|android_x)$/.test(app.platform??"")||(!app.platform&&navigator.maxTouchPoints>0);
  const optional=(fn:()=>void)=>{try{fn()}catch{/* An older Telegram client may not expose this capability. */}};
  const sync=()=>{
    root.toggleAttribute("data-fullscreen",Boolean(app.isFullscreen));
    for(const side of ["top","bottom","left","right"] as const){
      const inset=Math.max(0,app.safeAreaInset?.[side]??0);
      const content=Math.max(0,app.contentSafeAreaInset?.[side]??0);
      root.style.setProperty("--native-"+side,inset+"px");
      root.style.setProperty("--controls-"+side,content+"px");
    }
    window.dispatchEvent(new Event("vector-native"));
  };
  let swipesLocked=false;
  const nav=()=>{
    const modal=document.querySelector("dialog[open]");
    const home=location.pathname==="/"||location.pathname==="/search"||location.pathname==="/login";
    const params=new URLSearchParams(location.search);
    const nested=!!(params.get("tab")||params.get("q")||params.get("tag")||document.querySelector("[data-back-active]"));
    if(!home||modal||nested)app.BackButton?.show();
    else app.BackButton?.hide();
    if(supported(app,"7.7")&&swipesLocked!==!!modal){
      swipesLocked=!!modal;
      optional(()=>swipesLocked?app.disableVerticalSwipes?.():app.enableVerticalSwipes?.());
    }
  };
  const go=()=>{
    const modal=Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).at(-1);
    haptic("soft");
    if(modal){
      modal.dispatchEvent(new Event("cancel",{cancelable:true}));
      return;
    }
    const back=new Event("vector-back",{cancelable:true});
    if(window.dispatchEvent(back))backToPage();
  };
  const events=["safeAreaChanged","contentSafeAreaChanged","viewportChanged","fullscreenChanged","fullscreenFailed","activated"];
  events.forEach(event=>app.onEvent?.(event,sync));
  if(supported(app,"6.1")&&app.BackButton){
    app.BackButton.onClick(go);
    root.dataset.nativeBack="true";
  }
  const resume=()=>{ if(document.visibilityState!=="hidden") sync(); };
  window.addEventListener("vector-navigation",nav);
  window.addEventListener("popstate",nav);
  window.addEventListener("vector-modal",nav);
  window.addEventListener("pageshow",resume);
  window.addEventListener("focus",resume);
  document.addEventListener("visibilitychange",resume);
  optional(()=>app.setBackgroundColor?.("#070b0e"));
  if(supported(app,"6.9"))optional(()=>app.setHeaderColor?.("#070b0e"));
  if(supported(app,"7.10"))optional(()=>app.setBottomBarColor?.("#070b0e"));
  app.ready();
  optional(()=>app.expand?.());
  if(mobile&&supported(app,"8.0")&&!app.isFullscreen&&option("fullscreen"))optional(()=>app.requestFullscreen?.());
  sync();nav();
  return ()=>{
    events.forEach(event=>app.offEvent?.(event,sync));
    window.removeEventListener("vector-navigation",nav);
    window.removeEventListener("popstate",nav);
    window.removeEventListener("vector-modal",nav);
    window.removeEventListener("pageshow",resume);
    window.removeEventListener("focus",resume);
    document.removeEventListener("visibilitychange",resume);
    delete root.dataset.nativeBack;
    if(supported(app,"6.1"))app.BackButton?.offClick(go);
    if(swipesLocked)optional(()=>app.enableVerticalSwipes?.());
  };
}

export function TelegramBridge() {
  const path=usePathname();
  const router=useRouter();
  const routes=useRef(new Set<string>());
  useEffect(()=>{
    routes.current.add(path);
    window.dispatchEvent(new Event("vector-navigation"));
  },[path]);
  useEffect(()=>{
    let active=true;
    let detach:(()=>void)|undefined;
    const stop=listenToMobile();
    const back=()=>{if(routes.current.size>1&&history.length>1)router.back();else router.replace("/search")};
    const connect=()=>{
      if(!active||detach||!isMiniApp())return;
      void loadSDK().then(app=>{
        if(!active||detach||!app)return;
        restoreTelegramInitData(app);
        if(!app.initData)return;
        detach=attach(app,back);
      });
    };
    let checked="",inFlight="";
    const checkIdentity=()=>{
      if(!active||document.hidden||!isMiniApp())return;
      const data=miniAppInitData();
      if(!data||data===checked||data===inFlight)return;
      inFlight=data;
      void syncMiniAppSession(data).then(result=>{
        if(!active||!result.ok||miniAppInitData()!==data)return;
        checked=data;
        if(result.changed)location.reload();
      }).catch(()=>{}).finally(()=>{if(inFlight===data)inFlight=""});
    };
    const resume=()=>{if(!document.hidden){connect();checkIdentity()}};
    window.addEventListener("vector-native",checkIdentity);
    window.addEventListener("hashchange",resume);
    window.addEventListener("pageshow",resume);
    window.addEventListener("focus",resume);
    document.addEventListener("visibilitychange",resume);
    resume();
    return ()=>{
      active=false;
      window.removeEventListener("vector-native",checkIdentity);
      window.removeEventListener("hashchange",resume);
      window.removeEventListener("pageshow",resume);
      window.removeEventListener("focus",resume);
      document.removeEventListener("visibilitychange",resume);
      detach?.();
      stop();
    };
  },[router]);
  return null;
}
