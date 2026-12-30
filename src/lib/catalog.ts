import type { Lang } from "./lang";
import type { SecurityQuota, ModuleCommand } from "./module-view";

export type Platform = "heroku" | "hotaru";
export type Scope = "all" | Platform;
export type Vote = "like" | "dislike";
export type CatalogOrder = "personal" | "popular" | "new";
export type Tab = "search" | "profile" | "collections" | "stats";
export type Developer = {profile?:{display_name:string;avatar_key?:string;photo_url?:string|null}|null;author:string;display_name:string;module_count:number;likes:number;dislikes:number;is_official_developer:boolean};
export type Card = {
  reason?:"related"|"topic"|"author";
  id:string; platform:Platform; source_owner:string; name:string; class_name:string;
  description:string; locales?: Record<string,unknown> | null; version:string;
  banner?:string|null; developer:string; tags?:string[]; updated_at?:string;
  likes:number; dislikes:number; comments_count?:number;
  preview?:{commands:ModuleCommand[];total:number};saved?:boolean;user_action?:Vote|null;
  source_download_url?:string; is_official_developer?:boolean;
};
export type CatalogPage = {modules:Card[]; has_more:boolean; next_offset:number; total?:number};
export type Profile = {
  user:{avatar_key?:string;id:string;telegram_id:string;display_name:string;username:string|null;photo_url:string|null};
  telegram_linked?:boolean;telegram_profile_supported?:boolean;github_username:string|null;
  github_verified:boolean;
  dev_panel_access:boolean;
  is_official_developer:boolean;
  ratings:{action:Vote; module:Card;source_url:string}[];
  security_quota:SecurityQuota;
};
export type Collection = {
  banner?:{version:string;animated:boolean}|null;
  slug:string;name:string;description:string;privacy:string;show_author?:boolean;
  _count:{modules:number};updated_at?:string;
  owner?:{avatar_key?:string;telegram_id:string;display_name?:string;photo_url?:string|null;is_official_developer?:boolean};
  covers?:Pick<Card,"name"|"banner"|"description"|"platform">[];has_module?:boolean;
};
export type CoverUpload = {image:File;focus:number;axis:"x"|"y"|null};
export type CollectionInput = {upload?:CoverUpload|null;name:string;description:string;privacy:string;show_author:boolean};
export type Filters = {q:string;scope:Scope;order:CatalogOrder;tag:string};

export function parseFilters(params: Pick<URLSearchParams,"get">):Filters {
  const order=params.get("sort");
  const scope=params.get("platform");
  const tag=(params.get("tag")??"").trim().slice(0,100);
  const platform=tag.replace(/^#/,"").toLowerCase();
  return {
    q:(params.get("q")??"").slice(0,500),
    scope:platform==="hotaru"||platform==="heroku"?platform:scope==="heroku"||scope==="hotaru"?scope:"all",
    order: order==="new"||order==="popular"?order:"personal",
    tag:platform==="hotaru"||platform==="heroku"?"":tag,
  };
}

export function asTab(value:string|null):Tab {
  return value==="profile"||value==="collections"||value==="stats"?value:"search";
}

export function pathFor(item:Pick<Card,"name"|"source_owner"|"platform">) {
  return `/modules/${encodeURIComponent(item.source_owner)}/${encodeURIComponent(item.name)}/source?platform=${item.platform}`;
}

export function downloadFor(item:Card) {
  if(!item.source_download_url)return null;
  try {
    const url=new URL(item.source_download_url,"https://www.0xvector.lol");
    if(!url.pathname.startsWith("/api/modules/")||!url.pathname.endsWith("/download"))return null;
    url.searchParams.set("platform",item.platform);
    return url.pathname+url.search;
  }catch{return null}
}

export function describe(item:Pick<Card,"description"|"locales">, lang:Lang) {
  const localized=item.locales?.[lang==="ru"?"description_ru":"description_en"];
  const description = typeof localized==="string"&&localized.trim()?localized:item.description;
  return String(description??"").replace(/<[^>]{1,48}>/g,"").replace(/\s+/g," ").trim();
}

export function prettyName(item:{name:string}) {
  return item.name.replace(/^[^\p{L}\p{N}_@#]+/u,"").trim()||item.name;
}

export function authorName(item:Pick<Card,"developer"|"source_owner">) {
  return !item.developer||/^@?unknown$/i.test(item.developer)?"@"+item.source_owner:item.developer;
}

export function platformLabel(platform:Platform) {
  return platform==="hotaru"?"Hotaru":"Heroku";
}

export function feedPath(filters: Filters,seed:string,offset=0,seen=""){
  const params=new URLSearchParams({limit:"12",offset:String(offset)});
  if(filters.scope!=="all") params.set("platform",filters.scope);
  if(filters.tag){
    params.set("tag",filters.tag);
    return "/api/web/tags?"+params;
  }
  params.set("order",filters.order);
  params.set("seed",seed);
  if(seen && filters.order==="personal")params.set("seen_ids",seen);
  return "/api/web/recommendations?"+params;
}

export function searchPath(q:string,scope:Scope,preview=false){
  const params = new URLSearchParams({q,limit:preview?"8":"32",view:preview?"preview":"card"});
  if(scope==="all"||/(?:^|\s)#(heroku|hotaru)(?=\s|$)/i.test(q))params.set("scope","all");
  else params.set("platform",scope);
  return "/api/search?"+params;
}

export async function json<T>(url:string,options:RequestInit={}):Promise<T> {
  const response=await fetch(url,{cache:"no-store",...options});
  if(response.status===418){window.location.replace("/banned");throw new Error("blocked")}
  if(!response.ok)throw new Error(String(response.status));
  return response.json() as Promise<T>;
}

export function trackVisit(module:Card){
  void fetch("/api/web/modules/click",{
    method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},
    body:JSON.stringify({module_id:module.id,source_owner:module.source_owner,module_name:module.name,platform:module.platform}),
  }).catch(()=>{});
}
