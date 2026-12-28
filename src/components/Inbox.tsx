"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {BellIcon,ChecksIcon,GitBranchIcon,DownloadSimpleIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {ModalPresence} from "./ModalPresence";
import {UserAvatar,type Identity} from "./UserAvatar";
import type {Lang} from "@/lib/lang";
import "./inbox.css";

type Notice={id:string;kind:string;time:string;read:boolean;message:string;detail:string|null;url:string;name:string|null;actor:Identity|null};
export function unescapeText(value:string){return value.replace(/<br\s*\/?>/gi,"\n").replace(/<\/?(?:b|i|u|s|pre|code)>/gi,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&")}
export function Inbox({lang}:{lang:Lang}){
  const [open,setOpen]=useState(false),[items,setItems]=useState<Notice[]|null>(null),[error,setError]=useState(false),[unread,setUnread]=useState(false);
  const en=lang==="en",label=en?"Notifications":"Уведомления",count=items?.filter(i=>!i.read).length||0;
  const refresh=useCallback(async()=>{
    if(document.hidden)return;
    try{const r=await fetch("/api/me/notifications",{cache:"no-store"});if(!r.ok)throw Error();
      setItems((await r.json()).items);setError(false)
    }catch{setError(true)}
  },[]);
  useEffect(()=>{
    void refresh();
    const t=setInterval(refresh,open?20_000:90_000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(t);document.removeEventListener("visibilitychange",refresh)};
  },[open,refresh]);
  async function mark(ids:string[]){
    if(!ids.length)return;
    setItems(rows=>rows?.map(n=>ids.includes(n.id)?{...n,read:true}:n)??null);
    try{const r=await fetch("/api/me/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ids}),keepalive:true});if(!r.ok)throw Error()}
    catch{toast.error(en?"Could not mark as read":"Не удалось отметить прочитанным");void refresh()}
  }
  const labels:Record<string,string>=en?{reply:"replied",comment:"commented",like:"liked your message",update:"Module updated",accepted:"Repository published",failed:"Check failed",rejected:"Submission declined"}:{reply:"ответил",comment:"оставил комментарий",like:"оценил сообщение",update:"Обновление модуля",accepted:"Репозиторий опубликован",failed:"Ошибка проверки",rejected:"Заявка отклонена"};
  const rows=items?.filter(n=>!unread||!n.read);
  return <><button type="button" className="v-icon v-glass bell-control" onClick={()=>setOpen(true)} title={label} aria-label={label+(count?" · "+count:"")}>
    <BellIcon size={21} weight={count?"fill":"regular"}/>{count>0&&<b>{count}</b>}</button>
    <ModalPresence open={open} onClose={()=>setOpen(false)} label={label}>
      <section className="v-sheet inbox">
        <header><h2>{label}</h2><button className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setOpen(false)}><XIcon size={20}/></button></header>
        <div className="inbox-options"><button aria-pressed={!unread} onClick={()=>setUnread(false)}>{en?"All":"Все"}</button><button aria-pressed={unread} onClick={()=>setUnread(true)}>{en?"Unread":"Новые"} · {count}</button>
          {!!count&&<button onClick={()=>void mark(items!.filter(n=>!n.read).map(n=>n.id))}><ChecksIcon size={18}/>{en?"Read all":"Прочесть все"}</button>}</div>
        {error?<button onClick={refresh}>{en?"Retry":"Обновить"}</button>:!rows?<div className="v-skeleton" style={{height:158}}/>:!rows.length?
          <div className="inbox-quiet"><img src="/scenes/bell.webp" alt="" width="128" height="128"/><strong>{en?"All caught up":"Всё прочитано"}</strong>
            <p>{en?"Replies, module updates and submission results will appear here.":"Здесь появятся ответы, обновления модулей и результаты заявок."}</p></div>:
          rows.map(n=><Link className="notice" data-new={!n.read} href={n.url} prefetch={false} key={n.id} onClick={()=>{if(!n.read)void mark([n.id]);setOpen(false)}}>
            {n.actor?<UserAvatar user={n.actor} size={38}/>:n.kind==="update"?<DownloadSimpleIcon size={26}/>:<GitBranchIcon size={26}/>}
            <span><b>{n.actor?.display_name} {labels[n.kind]}{n.name?" · "+n.name:""}</b><span>{unescapeText(n.message)}</span>
              <small>{new Date(n.time).toLocaleString(lang,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></span>
          </Link>)}
      </section>
    </ModalPresence></>
}
