"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { feedPath, searchPath, json, prettyName, authorName, type Card, type CatalogPage, type Filters } from "@/lib/catalog";

type Entry = {key:string; page:CatalogPage; expires:number};
function wrap(items:Card[]):CatalogPage {
  return {modules:items,has_more:false,next_offset:items.length,total:items.length};
}
const rememberFor=90_000;

// Scoped to this page instance, so switching accounts never reuses a personal feed.
export function useCatalog(filters:Filters, first:CatalogPage|null, initialSeed:string, active:boolean) {
  const [seed,setSeed]=useState(initialSeed);
  const seen=useRef("");
  const q=filters.q.trim();
  const scope=filters.scope;
  const path=q?searchPath(q,scope):feedPath(filters,seed,0,seen.current);
  const cache=useRef(new Map<string,Entry>());
  const [data,setData]=useState<Entry|null>(()=>first?{key:path,page:first,expires:Date.now()+rememberFor}:null);
  const [loading,setLoading]=useState(!first);
  const [error,setError]=useState<string|null>(null);
  const [retry,setRetry]=useState(0);
  const [paging,setPaging]=useState(false);
  const [moreError,setMoreError]=useState(false);
  const request=useRef<AbortController|null>(null);
  const more=useRef<AbortController|null>(null);
  const latest=useRef(data);
  const store=useCallback((entry:Entry,permanent=true)=>{
    if(permanent){
      if(cache.current.size>=24)cache.current.delete(cache.current.keys().next().value!);
      cache.current.set(entry.key,entry);
    }
    latest.current=entry;
    setData(entry);
  },[]);

  useEffect(()=>{
    if(!active)return;
    const controller=new AbortController();
    const signal=controller.signal;
    request.current=controller;
    more.current?.abort();
    setError(null);
    setMoreError(false);
    setPaging(false);
    const previous=latest.current;
    const cached=cache.current.get(path)??(previous?.key===path?previous:null);
    if(cached && cached.expires>Date.now()){
      store(cached);
      setLoading(false);
      return ()=>controller.abort();
    }
    setLoading(true);
    let complete=false;
    const quick=q.length>=2?window.setTimeout(async()=>{
      try{
        const {results}=await json<{results:Card[]}>(searchPath(q,scope,true),{signal});
        if(signal.aborted||complete||!results.length)return;
        store({key:path,page:wrap(results),expires:0},false);
      }catch{/* Full results are already scheduled. */}
    },95):undefined;
    const timer=window.setTimeout(async()=>{
      try{
        const page=q?wrap((await json<{results:Card[]}>(path,{signal})).results):await json<CatalogPage>(path,{signal});
        if(signal.aborted)return;
        store({key:path,page,expires:Date.now()+rememberFor});
      }catch{
        if(!signal.aborted)setError(path);
      }finally{
        complete=true;
        if(!signal.aborted)setLoading(false);
      }
    },q?(q.length<2?180:270):0);
    return ()=>{controller.abort();more.current?.abort();window.clearTimeout(quick);window.clearTimeout(timer)};
  },[active,path,q,scope,retry,store]);

  const loadMore=useCallback(async()=>{
    if(!data || q || paging || more.current || !data.page.has_more || path!==data.key)return;
    const controller=new AbortController();
    more.current=controller;
    setPaging(true);
    setMoreError(false);
    try{
      const next=await json<CatalogPage>(feedPath(filters,seed,data.page.next_offset,seen.current),{signal:controller.signal});
      if(controller.signal.aborted)return;
      const modules=Array.from(new Map([...data.page.modules,...next.modules].map(item=>[item.id,item])).values());
      store({key:path,page:{...next,modules,has_more:next.has_more&&next.next_offset>data.page.next_offset},expires:Date.now()+rememberFor});
    }catch{if(!controller.signal.aborted)setMoreError(true)}
    finally{if(more.current===controller){more.current=null;setPaging(false)}}
  },[data,filters,paging,path,q,seed,store]);

  // Reuse a fresh cache entry immediately when the user flips between tabs or categories.
  const cached=data?.key===path?null:cache.current.get(path);
  const current=data?.key===path?data:(cached&&cached.expires>Date.now()?cached:null);
  const pending=!current;
  const failed=error===path;
  const local=useMemo(()=>{
    if(current)return current.page.modules;
    if(!q||!data)return [];
    const lower=q.toLowerCase();
    return data.page.modules.filter(item=>(scope==="all"||scope===item.platform)&&
      [prettyName(item),item.class_name,authorName(item),item.description].some(text=>text?.toLowerCase().includes(lower)));
  },[current,data,q,scope]);

  function refresh() {
    cache.current.delete(path);
    if(latest.current?.key===path)latest.current.expires=0;
    setRetry(x=>x+1);
  }

  function shuffle() {
    if(data)seen.current=data.page.modules.slice(0,60).map(item=>item.id).join(",");
    setSeed(Math.random().toString(36).slice(2));
  }
  return {items:local,loading:!failed&&(loading||pending),error:failed,refresh,shuffle,loadMore,paging,moreError,
    hasMore:!q && Boolean(current?.page.has_more),
    total:current?.page.total};
}
