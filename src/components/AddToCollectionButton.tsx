"use client";
import { useState, useEffect } from "react";
import { BookmarkSimpleIcon, CheckIcon, FolderSimpleIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { haptic } from "@/lib/tactile";
import { toast } from "sonner";
import { ModalPresence } from "./ModalPresence";
import { CollectionEditor } from "./CollectionEditor";
import { AuthRequiredModal } from "./AuthRequiredModal";
import { json, type Collection, type CollectionInput, type Platform } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";

type Props={moduleName:string;owner:string;lang:Lang;platform?:Platform;compact?:boolean;saved?:boolean};

export function AddToCollectionButton({moduleName,owner,lang,platform="heroku",compact=false,saved=false}:Props) {
  const en=lang==="en";
  const [open,setOpen]=useState(false);
  const [showAuth,setShowAuth]=useState(false);
  const [creating,setCreating]=useState(false);
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [savedHere,setSavedHere]=useState(saved);
  const [collections,setCollections]=useState<Collection[]|null>(null);
  const [retry,setRetry]=useState(0);
  const label=en?"Save to collection":"В коллекцию";
  const params=new URLSearchParams({module:moduleName,source_owner:owner,platform}).toString();
  useEffect(()=>{
    const sync=(e:Event)=>{
      const update=(e as CustomEvent).detail;
      if(update?.params===params)setSavedHere(update.saved);
    };
    window.addEventListener("vector-saved",sync);
    return ()=>window.removeEventListener("vector-saved",sync);
  },[params]);

  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    setCollections(null);
    setFailed(false);
    json<{collections:Collection[]}>("/api/collections/user/me?"+params,{signal:controller.signal})
      .then(data=>{
        setCollections(data.collections);
        setSavedHere(data.collections.some(item=>item.has_module));
      })
      .catch(error=>{
        if(controller.signal.aborted)return;
        if(error.message==="401"){setOpen(false);setShowAuth(true)}
        else setFailed(true);
      });
    return ()=>controller.abort();
  },[open,params,retry]);

  async function toggle(item:Collection,create=false) {
    if(busy)return;
    setBusy(true);
    try{
      await json("/api/collections/"+encodeURIComponent(item.slug)+"/modules",{
        method:item.has_module?"DELETE":"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({module_name:moduleName,source_owner:owner,platform}),
      });
      const updated={...item,has_module:!item.has_module,_count:{modules:Math.max(0,(item._count?.modules??0)+(item.has_module?-1:1))}};
      const next=create?[updated,...(collections??[])]:collections?.map(c=>c.slug===item.slug?updated:c)??[];
      setCollections(next);
      window.dispatchEvent(new CustomEvent("vector-saved",{detail:{params,saved:next.some(c=>c.has_module)}}));
      window.dispatchEvent(new Event("vector-collections"));
      haptic("success");
      toast.success(item.has_module?(en?"Removed from collection":"Убрано из коллекции"):(en?"Saved to ":"Сохранено в «")+item.name+(en?"":"»"));
      if(!item.has_module)setOpen(false);
    }catch{
      haptic("error");
      setRetry(x=>x+1);
      toast.error(en?"Could not change collection":"Не удалось обновить коллекцию");
    }finally{setBusy(false)}
  }
  async function create(data:CollectionInput) {
    const {collection}=await json<{collection:Collection}>("/api/collections",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}).catch(()=>{throw new Error(en?"Could not create collection":"Не удалось создать коллекцию")});
    setCreating(false);
    window.dispatchEvent(new Event("vector-collections"));
    await toggle(collection,true);
  }
  function close(){setOpen(false);setCreating(false)}
  return <>
    <button type="button" className={compact?"save-mini":"v-action ghost save-action"} aria-label={label+" · "+moduleName}
       title={label} aria-haspopup="dialog" data-saved={savedHere} onClick={()=>setOpen(true)}>
      <BookmarkSimpleIcon size={20} weight={savedHere?"fill":"bold"}/>{!compact&&label}
    </button>
    {open&&<ModalPresence open onClose={close} label={label} busy={busy}>
      <div className="v-save">
        <button type="button" className="modal-close" onClick={close} disabled={busy} aria-label={en?"Close":"Закрыть"}><XIcon size={19}/></button>
        {creating?<CollectionEditor lang={lang} initial={{privacy:"private"}} onSave={create} embedded onClose={()=>setCreating(false)}/>:<>
          <h2>{en?"Save module":"Сохранить модуль"}</h2>
          <p>{moduleName} · {platform==="hotaru"?"Hotaru":"Heroku"}</p>
          {failed?<button onClick={()=>setRetry(x=>x+1)}>{en?"Try again":"Попробовать снова"}</button>:!collections?
            <div className="v-skeleton" style={{height:52,borderRadius:15}}/>:
            collections.length?<div className="v-save-list">{collections.map(item=>
              <button type="button" data-saved={!!item.has_module} aria-pressed={!!item.has_module}
                disabled={busy} key={item.slug} onClick={()=>void toggle(item)}>
                <FolderSimpleIcon size={23} weight="duotone"/><span>{item.name}</span>
                {item.has_module?<CheckIcon size={20}/>:<PlusIcon size={18}/>}
              </button>)}</div>:<p>{en?"Create your first collection to keep this module.":"Создай первую коллекцию, чтобы сохранить этот модуль."}</p>}
          <button type="button" className="v-action primary" disabled={busy} onClick={()=>setCreating(true)}>
            <PlusIcon size={19}/>{en?"New collection":"Новая коллекция"}
          </button>
        </>}
      </div>
    </ModalPresence>}
    {showAuth&&<AuthRequiredModal lang={lang} onClose={()=>setShowAuth(false)} title={en?"Sign in":"Войти"} description={en?"Sign in to save modules.":"Войди, чтобы сохранять модули."}/>}
  </>;
}
