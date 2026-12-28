"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {BellIcon,ChecksIcon,GitBranchIcon,DownloadSimpleIcon,ChatCircleDotsIcon,
  ArrowBendUpLeftIcon,HeartIcon,CheckIcon,XIcon,EnvelopeSimpleIcon,WarningCircleIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {ModalPresence} from "./ModalPresence";
import {UserAvatar,type Identity} from "./UserAvatar";
import {Liquid} from "./Liquid";
import {haptic} from "@/lib/tactile";
import type {Lang} from "@/lib/lang";
import "./inbox.css";

type Notice={id:string;kind:string;time:string;read:boolean;message:string;detail:string|null;url:string;name:string|null;actor:Identity|null};
export function unescapeText(value:string){return value.replace(/<br\s*\/?>/gi,"\n").replace(/<\/?(?:b|i|u|s|pre|code)>/gi,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&")}

const conversation=new Set(["reply","comment","like"]);
const dateKey=(time:Date)=>time.getFullYear()*10000+time.getMonth()*100+time.getDate();
function groups(rows:Notice[],lang:Lang){
  const today=new Date(),yesterday=new Date();
  yesterday.setDate(today.getDate()-1);
  const buckets=new Map<string,Notice[]>();
  for(const item of rows){
    const time=new Date(item.time),key=dateKey(time);
    const group=key===dateKey(today)?lang==="en"?"Today":"Сегодня":key===dateKey(yesterday)?lang==="en"?"Yesterday":"Вчера":
      time.toLocaleDateString(lang,{day:"numeric",month:"long",year:time.getFullYear()===today.getFullYear()?undefined:"numeric"});
    if(!buckets.has(group))buckets.set(group,[]);
    buckets.get(group)!.push(item);
  }
  return Array.from(buckets);
}
function NoticeIcon({notice:n}:{notice:Notice}){
  const Icon=n.kind==="like"?HeartIcon:n.kind==="reply"?ArrowBendUpLeftIcon:n.kind==="comment"?ChatCircleDotsIcon:
    n.kind==="update"?DownloadSimpleIcon:n.kind==="failed"||n.kind==="rejected"?WarningCircleIcon:GitBranchIcon;
  return <span className="notice-art" data-activity={n.kind}>
    {n.actor?<><UserAvatar user={n.actor} size={44} lazy/><i><Icon size={13} weight={n.kind==="like"?"fill":"bold"}/></i></>:
      <Icon size={23} weight="duotone"/>}
  </span>;
}

export function Inbox({lang}:{lang:Lang}){
  const [open,setOpen]=useState(false),[items,setItems]=useState<Notice[]|null>(null),[error,setError]=useState(false);
  const [filter,choose]=useState(0),[saving,setSaving]=useState(false);
  const serial=useRef(0),pending=useRef(false),last=useRef(0),stream=useRef<HTMLDivElement>(null);
  const en=lang==="en",label=en?"Notifications":"Уведомления",count=items?.filter(i=>!i.read).length||0;
  const refresh=useCallback(async()=>{
    if(document.hidden||pending.current)return;
    const token=++serial.current;
    try{
      const r=await fetch("/api/me/notifications",{cache:"no-store"});
      if(!r.ok)throw Error();
      const data=await r.json();
      if(serial.current!==token)return;
      setItems(data.items);setError(false);last.current=Date.now();
    }catch{if(token===serial.current)setError(true)}
  },[]);
  useEffect(()=>{
    if(Date.now()-last.current>8_000)void refresh();
    const t=setInterval(refresh,open?25_000:90_000);
    const update=()=>{if(Date.now()-last.current>8000)void refresh()};
    document.addEventListener("visibilitychange",update);
    return ()=>{clearInterval(t);document.removeEventListener("visibilitychange",update)};
  },[open,refresh]);

  async function mark(ids:string[],read=true){
    if(!ids.length||pending.current)return;
    pending.current=true;setSaving(true);++serial.current;
    setItems(rows=>rows?.map(n=>ids.includes(n.id)?{...n,read}:n)??null);
    try{
      const r=await fetch("/api/me/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ids,read}),keepalive:true});
      if(!r.ok)throw Error();
      last.current=Date.now();
    }catch{
      setItems(rows=>rows?.map(n=>ids.includes(n.id)?{...n,read:!read}:n)??null);
      last.current=0;
      toast.error(en?"Could not update notifications":"Не удалось обновить уведомления");
    }finally{setSaving(false);pending.current=false}
  }
  const filters=en?["All","Unread","Chat","Modules"]:["Все","Новые","Чат","Модули"];
  const labels:Record<string,string>=en?
    {reply:"Reply",comment:"Comment",like:"Liked your message",update:"New version",accepted:"Repository added",failed:"Check failed",rejected:"Submission declined"}:
    {reply:"Ответ",comment:"Комментарий",like:"Нравится",update:"Обновление",accepted:"Репозиторий добавлен",failed:"Ошибка проверки",rejected:"Заявка отклонена"};
  const rows=items?.filter(n=>filter===0||filter===1&&!n.read||filter===2&&conversation.has(n.kind)||filter===3&&!conversation.has(n.kind));
  const readAll=en?"Mark all as read":"Прочитать все";
  const empty=filter===1?(en?"All caught up":"Всё прочитано"):(en?"No notifications yet":"Пока тихо");
  return <><button type="button" className="v-icon v-glass bell-control" onClick={()=>{choose(0);setOpen(true)}} title={label} aria-label={label+(count?" · "+count:"")}>
    <BellIcon size={21} weight={count?"fill":"regular"}/>{count>0&&<b>{count}</b>}</button>
    <ModalPresence open={open} onClose={()=>setOpen(false)} label={label}>
      <section className="v-sheet inbox">
        <header><h2>{label}{count>0&&<small>{count}</small>}</h2>
          {!!count&&<button type="button" className="v-icon mark-all" disabled={saving} onClick={()=>{haptic("success");void mark(items!.filter(n=>!n.read).map(n=>n.id))}} title={readAll} aria-label={readAll}>
            <ChecksIcon weight="bold" size={20}/></button>}
          <button type="button" className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setOpen(false)}><XIcon size={20}/></button></header>
        <div className="notice-tabs" role="group" aria-label={en?"Filter":"Фильтр"}>
          <Liquid index={filter}/>
          {filters.map((tab,i)=><button type="button" key={tab} aria-pressed={i===filter} onClick={()=>{choose(i);stream.current?.scrollTo(0,0)}}>{tab}</button>)}
        </div>
        <div className="notice-stream" ref={stream}>
          {error&&<button className="inbox-retry" onClick={refresh}>{en?"Couldn’t load. Retry":"Не загрузилось. Повторить"}</button>}
          {!rows&&!error?<div className="inbox-wait">{[0,1,2].map(n=><div key={n} className="v-skeleton"/>)}</div>:
            !rows?.length&&!error?<div className="inbox-quiet">
              <img src="/scenes/bell.webp" alt="" width="134" height="134"/><strong>{empty}</strong>
              <p>{filter===1?(en?"New activity will appear here.":"Новые события появятся здесь."):
                filter===2?(en?"Replies, comments and likes will appear here.":"Здесь появятся комментарии, ответы и лайки."):
                filter===3?(en?"Track your submissions and new releases here.":"Здесь появятся результаты заявок и новые версии."):
                en?"Your replies, releases and submission results will appear here.":"Здесь появятся ответы, обновления модулей и результаты заявок."}</p>
            </div>:groups(rows??[],lang).map(([day,notices])=><section className="notice-day" key={day}>
              <h3>{day}</h3>
              {notices.map(n=>{
                const isUpdate=n.kind==="update",title=n.actor?.display_name||(isUpdate?n.name:labels[n.kind]);
                const toggle=n.read?(en?"Mark as unread":"Отметить непрочитанным"):(en?"Mark as read":"Прочитать");
                const sub=isUpdate?[labels.update,n.message].filter(Boolean).join(" · "):
                  conversation.has(n.kind)?[labels[n.kind],n.name].filter(Boolean).join(" · "):
                  n.kind==="accepted"&&n.detail&&/^\d+$/.test(n.detail)?(en?"Modules added":"Добавлено модулей")+" · "+n.detail:"";
                const body=isUpdate?n.detail:n.message;
                return <div className="notice-row" key={n.id} data-new={!n.read}>
                  <Link className="notice-link" href={n.url} prefetch={false} onClick={()=>{if(!n.read)void mark([n.id]);setOpen(false)}}>
                    <NoticeIcon notice={n}/>
                    <div className="notice-copy">
                      <div><strong>{title}</strong><time dateTime={n.time}>{new Date(n.time).toLocaleTimeString(lang,{hour:"2-digit",minute:"2-digit"})}</time></div>
                      {sub&&<small>{sub}</small>}{body&&<span>{unescapeText(body)}</span>}
                    </div>
                  </Link>
                  <button type="button" disabled={saving} className="notice-read" aria-label={toggle+" · "+title} title={toggle}
                    onClick={()=>{haptic("select");void mark([n.id],!n.read)}}>
                    {n.read?<EnvelopeSimpleIcon size={16}/>:<><i/><CheckIcon className="read-tick" size={18} weight="bold"/></>}
                  </button>
                </div>;
              })}
            </section>)}
        </div>
      </section>
    </ModalPresence></>
}
