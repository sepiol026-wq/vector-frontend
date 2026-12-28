"use client";
import {OfficialBadge} from "./OfficialBadge";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type FormEvent,type TouchEvent} from "react";
import {ArrowBendUpLeftIcon,ArrowDownIcon,ArrowUpIcon,CheckIcon,ChatCircleDotsIcon,CopyIcon,
  DotsThreeIcon,HeartIcon,LinkSimpleIcon,PencilSimpleIcon,SmileyIcon,
  TranslateIcon,TrashSimpleIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {telegramProfileUrl} from "@/lib/telegram-links";
import type {ModuleComment as Message,ModuleView} from "@/lib/module-view";
import {json} from "@/lib/catalog";
import {haptic} from "@/lib/tactile";
import type {Lang} from "@/lib/lang";
import {UserAvatar} from "./UserAvatar";
import {ModalPresence} from "./ModalPresence";
import {AuthRequiredModal} from "./AuthRequiredModal";
import {unescapeText} from "./Inbox";
import "./conversation.css";

type Page={comments:Message[];more:boolean;total:number};
type Mode={kind:"reply"|"edit";message:Message};
type Props={url:string;lang:Lang;me:ModuleView["user"];initial:Page;active:boolean;updateCount:(count:number)=>void};
const reactions=["👍","❤️","🔥","👏","😂","🎯","🤔","🙏","👀","💡","🫶","✨"];
const bodyHeaders={"Content-Type":"application/json"};
const text=(m:Message)=>unescapeText(m.body);
const link=(id:string)=>"#comment-"+id;
const hashId=()=>/^#comment-([\w-]+)$/.exec(location.hash)?.[1];
function reveal(id:string,flash=true){
  requestAnimationFrame(()=>{
    const row=document.getElementById("comment-"+id);
    if(!row)return;
    row.scrollIntoView({block:"center",behavior:"instant"});
    if(flash)row.animate([{backgroundColor:"rgb(124 248 219 / .23)"},{backgroundColor:"transparent"}],{duration:1250});
  });
}
function date(value:string,lang:Lang,day=false){
  return new Intl.DateTimeFormat(lang,day?{day:"numeric",month:"long",year:"numeric"}:{hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(value));
}
function MessageText({body}:{body:string}){
  return <>{body.split(/(https?:\/\/[^\s<>"\u0000-\u001f]+)/ig).map((part,i)=>i%2?
    <a key={i} href={part} target="_blank" rel="noreferrer nofollow ugc">{part}</a>:part)}</>;
}
function Bubble({item:m,lang,onLike,onMenu,onReply,onJump,translation,likeBusy,continued}:{
  item:Message;lang:Lang;onLike:()=>void;onMenu:()=>void;onReply:()=>void;onJump:(id:string)=>void;translation?:string;likeBusy:boolean;continued:boolean;
}){
  const en=lang==="en",own=m.can_edit;
  const start=useRef<{x:number;y:number;ready:boolean}|null>(null);
  const el=useRef<HTMLElement>(null);
  const href=telegramProfileUrl(m.author_username,m.author_telegram_id);
  const name=<>{m.author_name}{m.is_official_developer&&<OfficialBadge size={15} title={lang==="ru"?"Подтверждённый автор":"Verified author"}/>}</>;
  const portrait=<UserAvatar user={{display_name:m.author_name,photo_url:m.author_photo_url,avatar_key:m.author_key,telegram_id:m.author_telegram_id||undefined}} size={35} lazy/>;
  const more=en?"Message actions":"Действия с сообщением";
  function move(e:TouchEvent){
    const from=start.current,touch=e.touches[0];
    if(!from||!touch)return;
    const dx=Math.max(0,from.x-touch.clientX);
    if(Math.abs(from.y-touch.clientY)>Math.max(14,dx*.55)){reset();return}
    if(dx>9)el.current?.style.setProperty("--shift",-Math.min(62,dx*.8)+"px");
    if(dx>58&&!from.ready)haptic("light");
    from.ready=dx>58;
  }
  function reset(){
    el.current?.style.removeProperty("--shift");
    start.current=null;
  }
  return <article id={"comment-"+m.id} className="msg" ref={el} data-self={own} data-joined={continued}
    onTouchStart={e=>{const t=e.touches[0];if(t&&e.touches.length===1)start.current={x:t.clientX,y:t.clientY,ready:false}}}
    onTouchMove={move} onTouchCancel={reset} onTouchEnd={()=>{if(start.current?.ready)onReply();reset()}}>
    {!own&&<span className="msg-face">{!continued&&(href?<a href={href} target="_blank" rel="noopener noreferrer nofollow">{portrait}</a>:portrait)}</span>}
    <div className="bubble">
      {!own&&!continued&&(href?<a href={href} className="msg-handle" rel="noopener noreferrer nofollow" target="_blank">{name}</a>:<strong className="msg-handle">{name}</strong>)}
      {m.reply_to&&<button className="quote" onClick={()=>onJump(m.reply_to!.id)}>
        <b>{m.reply_to.author_name}</b><span>{unescapeText(m.reply_to.body)}</span></button>}
      <p dir="auto"><MessageText body={translation||text(m)}/></p>
      <footer>
        <button className="msg-heart" aria-pressed={!!m.liked} onClick={onLike} disabled={likeBusy} aria-label={en?"Like message":"Нравится сообщение"}>
          <HeartIcon size={17} weight={m.liked?"fill":"regular"}/>{m.likes||""}</button>
        <button className="msg-reply" onClick={onReply} aria-label={en?"Reply":"Ответить"}><ArrowBendUpLeftIcon size={17}/></button>
        <time dateTime={m.created_at} title={date(m.created_at,lang,true)}>
          {translation&&(en?"translated · ":"перевод · ")}
          {Date.parse(m.updated_at)-Date.parse(m.created_at)>1000&&(en?"edited · ":"изм. · ")}
          {date(m.created_at,lang)}</time>
        <button aria-label={more} onClick={onMenu}><DotsThreeIcon weight="bold" size={22}/></button>
      </footer>
    </div>
  </article>
}

export function ModuleComments({url,me,initial,lang,active,updateCount}:Props){
  const en=lang==="en";
  const [base,query]=url.split("?");
  const path=(suffix="",params="")=>base+"/comments"+suffix+"?"+query+"&view=thread"+params;
  const endpoint=path(),storage="vector:comment:"+me?.id+":"+url;
  const [rows,setRows]=useState(initial.comments),[more,setMore]=useState(initial.more);
  const [historyView,setHistoryView]=useState(false),[busy,setBusy]=useState(false),[paging,setPaging]=useState(false);
  const [value,setValue]=useState(""),[mode,setMode]=useState<Mode|null>(null),[menu,setMenu]=useState<Message|null>(null);
  const [login,setLogin]=useState(false),[emojis,setEmojis]=useState(false),[deleting,setDeleting]=useState(false);
  const [translations,setTranslations]=useState<Record<string,string>>({}),[working,setWorking]=useState<Set<string>>(new Set());
  const [below,setBelow]=useState(0),[offline,setOffline]=useState(false);
  const input=useRef<HTMLInputElement>(null),end=useRef<HTMLDivElement>(null),draft=useRef(""),seen=useRef(false);
  const generation=useRef(0),lastRead=useRef(0),current=useRef(rows),ops=useRef(new Set<string>());
  current.current=rows;
  const content=value.trim();
  const focus=()=>input.current?.focus({preventScroll:true});
  useEffect(()=>{if(mode&&!menu){const t=setTimeout(focus,215);return ()=>clearTimeout(t)}},[menu,mode]);
  const down=useCallback(()=>{requestAnimationFrame(()=>{
    if(end.current?.getClientRects().length)end.current.scrollIntoView({block:"end",behavior:"instant"});
    setBelow(0);
  })},[]);
  const fail=useCallback((e:unknown)=>{
    const code=e instanceof Error?e.message:"";
    if(code==="401"){setLogin(true);return}
    haptic("error");
    toast.error(code==="429"?(en?"Wait a couple of seconds":"Подожди пару секунд"):
      code==="409"?(en?"You already sent this message":"Ты уже отправил это сообщение"):
      code==="404"?(en?"Message no longer available":"Сообщение уже недоступно"):
      en?"Could not complete the action":"Не удалось выполнить действие");
  },[en]);
  function save(next:string){
    draft.current=next;
    try{if(next)sessionStorage.setItem(storage,next);else sessionStorage.removeItem(storage)}catch{}
  }
  useLayoutEffect(()=>{try{draft.current=sessionStorage.getItem(storage)||"";setValue(draft.current)}catch{}},[storage]);
  function write(next:string){setValue(next);if(mode?.kind!=="edit")save(next)}
  function reset(){setMode(null);setValue(draft.current);setEmojis(false)}
  function start(kind:Mode["kind"],message:Message){
    if(!me){setLogin(true);return}
    setMode({kind,message});setValue(kind==="edit"?text(message):draft.current);setMenu(null);setEmojis(false);
    focus();requestAnimationFrame(focus);
  }
  const pull=useCallback(async(kind:"silent"|"latest"|"older"|"jump",anchor?:string)=>{
    if(kind==="silent"&&ops.current.size)return;
    const seq=++generation.current;
    const old=current.current;
    const first=old[0]?.id;
    const extra=anchor?"&anchor="+encodeURIComponent(anchor):kind==="older"&&first?"&before="+encodeURIComponent(first):"";
    if(kind!=="silent")setPaging(true);
    lastRead.current=Date.now();
    try{
      const data=await json<Page>(endpoint+extra);
      if(seq!==generation.current)return;
      setOffline(false);updateCount(data.total);
      if(kind==="older"){
        const node=first?document.getElementById("comment-"+first):null;
        const top=node?.getBoundingClientRect().top??0;
        setRows(list=>[...data.comments,...list]);setMore(data.more);
        requestAnimationFrame(()=>{if(node)window.scrollBy(0,node.getBoundingClientRect().top-top)});
      }else if(anchor){
        if(!data.comments.some(c=>c.id===anchor)){toast.info(en?"Message unavailable":"Сообщение недоступно");return}
        setRows(data.comments);setMore(data.more);setHistoryView(true);reveal(anchor);
      }else{
        const bottom=(end.current?.getBoundingClientRect().bottom??0)-innerHeight<105;
        const pivot=data.comments[0],cut=pivot?old.findIndex(m=>m.id===pivot.id):-1;
        const prior=kind==="silent"&&data.more&&cut>0?old.slice(0,cut):[];
        const added=data.comments.filter(c=>!old.some(o=>o.id===c.id)).length;
        setRows([...prior,...data.comments]);setHistoryView(false);
        if(!prior.length)setMore(data.more);
        if(kind==="latest"||added&&bottom)down();
        else if(added)setBelow(n=>n+added);
      }
    }catch(error){if(kind==="silent")setOffline(true);else fail(error)}
    finally{if(kind!=="silent")setPaging(false)}
  },[endpoint,en,updateCount,down,fail]);
  const jump=useCallback((id:string)=>{
    if(current.current.some(row=>row.id===id))reveal(id);
    else void pull("jump",id);
  },[pull]);
  useEffect(()=>{
    if(!active)return;
    function open(){
      const target=hashId();
      if(target)jump(target);
      else if(!seen.current){seen.current=true;down()}
    }
    open();window.addEventListener("hashchange",open);
    return ()=>window.removeEventListener("hashchange",open);
  },[active,down,jump]);
  useEffect(()=>{
    if(!active)return;
    const refresh=()=>{
      if(document.hidden||historyView||paging||busy||Date.now()-lastRead.current<6500)return;
      void pull("silent");
    };
    const t=setInterval(refresh,14000);
    window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(t);
      window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh)};
  },[active,historyView,pull,paging,busy]);
  useEffect(()=>{
    if(!active)return;
    function back(event:Event){
      if(emojis){event.preventDefault();setEmojis(false)}
      else if(mode){event.preventDefault();setMode(null);setValue(draft.current)}
      else if(document.activeElement===input.current){event.preventDefault();input.current?.blur()}
    }
    window.addEventListener("vector-back",back);
    return ()=>window.removeEventListener("vector-back",back);
  },[active,emojis,mode]);
  async function submit(e:FormEvent){
    e.preventDefault();
    if(!me){setLogin(true);return}
    if(content.length<2||content.length>1800||busy)return;
    ++generation.current;setBusy(true);setEmojis(false);focus();
    const editing=mode?.kind==="edit";
    try{
      if(editing){
        const {comment}=await json<{comment:Message}>(path("/"+mode.message.id),{method:"PATCH",headers:bodyHeaders,body:JSON.stringify({body:content})});
        setRows(old=>old.map(m=>m.id===comment.id?{...m,...comment}:m.reply_to?.id===comment.id?{...m,reply_to:{...m.reply_to,body:comment.body}}:m));
        setTranslations(t=>({...t,[comment.id]:""}));
        reveal(comment.id);
      }else{
        const data=await json<Page>(endpoint,{method:"POST",headers:bodyHeaders,body:JSON.stringify({body:content,parent_id:mode?.message.id})});
        const start=data.comments[0]?.id;
        const n=rows.findIndex(m=>m.id===start);
        setRows([...(n>0&&data.more&&!historyView?rows.slice(0,n):[]),...data.comments]);
        updateCount(data.total);setHistoryView(false);if(n<=0||historyView)setMore(data.more);
        save("");down();
        if(hashId())history.replaceState(history.state,"","#module-comments");
      }
      haptic("success");reset();
    }catch(err){fail(err)}
    finally{setBusy(false)}
  }
  async function like(m:Message){
    if(!me){setLogin(true);return}
    if(ops.current.has(m.id))return;
    ++generation.current;ops.current.add(m.id);setWorking(new Set(ops.current));
    const patch=(data:Pick<Message,"liked"|"likes">)=>setRows(rows=>rows.map(r=>r.id===m.id?{...r,...data}:r));
    patch({liked:!m.liked,likes:Math.max(0,(m.likes||0)+(m.liked?-1:1))});
    try{
      const {liked,likes}=await json<Pick<Message,"liked"|"likes">>(path("/"+m.id+"/like"),{method:m.liked?"DELETE":"PUT"});
      patch({liked,likes});
    }catch(error){patch({liked:m.liked,likes:m.likes});fail(error)}
    finally{ops.current.delete(m.id);setWorking(new Set(ops.current))}
  }
  async function remove(m:Message){
    setBusy(true);++generation.current;
    try{
      await json(path("/"+m.id),{method:"DELETE"});
      setRows(rows=>rows.filter(r=>r.id!==m.id).map(r=>r.reply_to?.id===m.id?{...r,reply_to:null}:r));
      if(mode?.message.id===m.id)reset();
      setMenu(null);setDeleting(false);haptic("success");
      if(hashId()===m.id)history.replaceState(history.state,"","#module-comments");
      await pull(historyView?"latest":"silent");
    }catch(e){fail(e)}finally{setBusy(false)}
  }
  async function translate(m:Message){
    if(!me){setMenu(null);setLogin(true);return}
    setBusy(true);
    try{
      const translation=translations[m.id]?"":(await json<{translation:string}>(path("/translate"),{method:"POST",headers:bodyHeaders,body:JSON.stringify({comment_id:m.id,lang})})).translation;
      setTranslations(t=>({...t,[m.id]:unescapeText(translation)}));setMenu(null);
    }catch{toast.error(en?"Translation unavailable":"Перевод недоступен")}finally{setBusy(false)}
  }
  async function copy(s:string){
    try{await navigator.clipboard.writeText(s);toast.success(en?"Copied":"Скопировано");setMenu(null)}catch(e){fail(e)}
  }
  const placeholder=mode?.kind==="edit"?(en?"Edit message":"Изменить сообщение"):mode?(en?"Reply to ":"Ответ для ")+mode.message.author_name:(en?"Write a message":"Сообщение…");
  const send=mode?.kind==="edit"?(en?"Save":"Сохранить"):(en?"Send":"Отправить");
  const moreTitle=en?"Message actions":"Действия с сообщением";
  return <section className="thread" aria-label={en?"Discussion":"Обсуждение"}>
    {offline&&<button className="thread-earlier" onClick={()=>void pull("silent")}>{en?"Reconnect":"Обновить сообщения"}</button>}
    {more&&<button type="button" className="thread-earlier" disabled={paging} onClick={()=>void pull("older")}>{paging?"…":en?"Earlier messages":"Более ранние сообщения"}</button>}
    <div className="thread-stream" role="log" aria-live="polite">
    {!rows.length?<div className="thread-empty">
      <div className="chat-art" aria-hidden><ChatCircleDotsIcon size={76} weight="duotone"/><HeartIcon weight="fill" size={24}/></div>
      <h2>{en?"Start a conversation":"Начни обсуждение"}</h2>
      <p>{en?"Ask the author a question or share how you use this module.":"Задай вопрос автору или расскажи, как используешь модуль."}</p>
      <button className="v-text-link" onClick={()=>me?focus():setLogin(true)}>{en?"Write first":"Написать первым"}<ArrowDownIcon size={17}/></button>
    </div>:rows.map((m,i)=>{
      const previous=rows[i-1];
      const day=date(m.created_at,lang,true);
      const newDay=!previous||day!==date(previous.created_at,lang,true);
      const joined=!newDay&&previous?.author_key!==undefined&&previous.author_key===m.author_key&&Date.parse(m.created_at)-Date.parse(previous.created_at)<180000;
      return <div key={m.id}>
        {newDay&&<div className="msg-day"><span>{day}</span></div>}
        <Bubble item={m} lang={lang} continued={joined} onMenu={()=>{setDeleting(false);setMenu(m)}} onJump={jump} onReply={()=>start("reply",m)}
          likeBusy={working.has(m.id)} onLike={()=>void like(m)} translation={translations[m.id]}/>
      </div>
    })}</div>
    <div ref={end} className="thread-end"/>
    <div className="message-float">
      {(below>0||historyView)&&<button className="thread-latest" onClick={()=>{history.replaceState(history.state,"","#module-comments");void pull("latest")}}>
        <ArrowDownIcon size={16}/>{historyView?(en?"Latest":"К последним"):below}</button>}
      {emojis&&<div className="thread-emoji v-glass">{reactions.map(r=><button key={r} type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>{
        const el=input.current;
        if(!el||value.length+r.length>1800)return;
        const i=el.selectionStart??value.length;write(value.slice(0,i)+r+value.slice(el.selectionEnd??i));
        setEmojis(false);focus();requestAnimationFrame(()=>el.setSelectionRange(i+r.length,i+r.length));
      }}>{r}</button>)}</div>}
      {me?<form className="message-line v-glass" onSubmit={submit}>
        {mode?<button className="cancel-message" type="button" onClick={reset} title={placeholder} aria-label={en?"Cancel":"Отменить"}><XIcon size={17}/>{mode.kind==="edit"?<PencilSimpleIcon size={16}/>:<ArrowBendUpLeftIcon size={16}/>}</button>:
        <button type="button" aria-label={en?"Emoji":"Эмодзи"} aria-expanded={emojis} onMouseDown={e=>e.preventDefault()} onClick={()=>setEmojis(e=>!e)}><SmileyIcon size={25}/></button>}
        <input ref={input} value={value} onChange={e=>write(e.target.value)} onKeyDown={e=>{
          if(e.key==="Escape"){if(emojis)setEmojis(false);else if(mode)reset();else input.current?.blur()}
          if(e.key==="Enter"&&e.nativeEvent.isComposing)e.preventDefault()
        }} onFocus={()=>setEmojis(false)} type="text" autoComplete="off" readOnly={busy} maxLength={1800} placeholder={placeholder} aria-label={placeholder} enterKeyHint="send"/>
        {value.length>1620&&<small>{1800-value.length}</small>}
        <button className="msg-send" aria-label={send} title={send} disabled={busy||content.length<2} onMouseDown={e=>e.preventDefault()} type="submit">{busy?<i/>:mode?.kind==="edit"?<CheckIcon weight="bold" size={22}/>:<ArrowUpIcon size={23} weight="bold"/>}</button>
      </form>:<button className="message-line v-glass join-thread" onClick={()=>setLogin(true)}>{en?"Sign in to reply":"Войди, чтобы написать"}</button>}
    </div>
    <ModalPresence open={!!menu} label={moreTitle} busy={busy} onClose={()=>setMenu(null)}>
      <section className="v-sheet msg-actions">{menu&&<>
        <header><h2>{deleting?(en?"Delete message?":"Удалить сообщение?"):menu.author_name}</h2><button className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setMenu(null)}><XIcon size={18}/></button></header>
        <p>{text(menu).slice(0,145)}</p>
        {deleting?<><button onClick={()=>setDeleting(false)}><XIcon/>{en?"Cancel":"Отмена"}</button><button className="msg-danger" disabled={busy} onClick={()=>void remove(menu)}><TrashSimpleIcon/>{en?"Delete":"Удалить"}</button></>:<>
          <button onClick={()=>start("reply",menu)}><ArrowBendUpLeftIcon/>{en?"Reply":"Ответить"}</button>
          <button onClick={()=>void copy(text(menu))}><CopyIcon/>{en?"Copy":"Скопировать"}</button>
          <button onClick={()=>void copy(location.origin+location.pathname+location.search+link(menu.id))}><LinkSimpleIcon/>{en?"Copy link":"Ссылка на сообщение"}</button>
          <button disabled={busy} onClick={()=>void translate(menu)}><TranslateIcon/>{translations[menu.id]?(en?"Show original":"Показать оригинал"):(en?"Translate":"Перевести")}</button>
          {menu.can_edit&&<><button onClick={()=>start("edit",menu)}><PencilSimpleIcon/>{en?"Edit":"Изменить"}</button>
            <button className="msg-danger" onClick={()=>setDeleting(true)}><TrashSimpleIcon/>{en?"Delete":"Удалить"}</button></>}
        </>}
      </>}</section>
    </ModalPresence>
    {login&&<AuthRequiredModal title={en?"Sign in":"Войти"} lang={lang} description={en?"Continue with Telegram to participate.":"Войди через Telegram, чтобы участвовать в обсуждении."} onClose={()=>setLogin(false)}/>}
  </section>
}
