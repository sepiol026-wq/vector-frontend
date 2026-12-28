"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {ArrowDownIcon,ArrowUpRightIcon,ArrowsInSimpleIcon,ArrowsOutSimpleIcon,CaretDownIcon,CaretUpIcon,
 CheckIcon,CopyIcon,DotsThreeIcon,FileCodeIcon,LinkIcon,MagnifyingGlassIcon,MinusIcon,PlusIcon,
 TextAlignLeftIcon,TextIndentIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {ModalPresence} from "./ModalPresence";
import type {Lang} from "@/lib/lang";
import "./code-reader.css";

type Props={code:string;language:string;file:string;label:string;lang:Lang;raw:string;download:string;
  jump?:{line:number;file?:string};bundle?:string};
let lazy:Promise<typeof import("./source-editor")>|undefined;
export const loadEditor=()=>lazy??=import("./source-editor").catch(e=>{lazy=undefined;throw e});
type Reader=ReturnType<typeof import("./source-editor").createEditor>;
export default function CodeBlock(props:Props){
  const [remote,setRemote]=useState<{url:string;source:string}|null>(null);
  const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
  const {code,raw,lang}=props;
  useEffect(()=>{
    if(code||props.bundle)return;
    const c=new AbortController();
    setFailed(false);
    void fetch(raw,{signal:c.signal,redirect:"error"}).then(async response=>{
      if(!response.ok)throw new Error();
      const source=await response.text();
      if(!c.signal.aborted)setRemote({url:raw,source});
    }).catch(()=>{if(!c.signal.aborted)setFailed(true)});
    return ()=>c.abort();
  },[code,raw,retry,props.bundle]);
  if(!code&&!props.bundle&&remote?.url!==raw)return <div className="v-pane commands-panel">
    {failed?<button className="v-action ghost" onClick={()=>setRetry(i=>i+1)}>{lang==="en"?"Retry":"Загрузить ещё раз"}</button>:
    <div role="status" className="release-wait" aria-label={lang==="en"?"Loading source":"Загружаем код"}><i/><i/><i/><i/></div>}
  </div>;
  return <ReaderBody {...props} code={code||remote?.source||""}/>
}
function ReaderBody({code,language,file,label,lang,raw,download,jump,bundle}:Props){
  const en=lang==="en",host=useRef<HTMLDivElement>(null),root=useRef<HTMLElement>(null),editor=useRef<Reader|null>(null),input=useRef<HTMLInputElement>(null);
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false),[wrap,setWrap]=useState(false),[count,setCount]=useState(0),[index,setIndex]=useState(0);
  const [find,setFind]=useState(false),[value,setValue]=useState(""),[full,setFull]=useState(false),[menu,setMenu]=useState(false),[font,setFont]=useState(13);
  const [line,setLine]=useState(1),[copied,setCopied]=useState(false);
  const labels=en?["Find in file","Wrap lines","Copy code","Expand","Exit full screen","More","Go to line"]:["Найти в файле","Перенос строк","Копировать код","На весь экран","Свернуть","Ещё","Перейти к строке"];
  const fileLabel=bundle||file;
  useEffect(()=>{
    let live=true;
    const mount=host.current!;
    setReady(false);
    let initialWrap=false;
    try{
      initialWrap=localStorage.getItem("vector:code-wrap")==="1";
      const size=Number(localStorage.getItem("vector:code-size"));
      if(size>=11&&size<=21)setFont(size)
    }catch{}
    setWrap(initialWrap);
    void loadEditor().then(({createEditor})=>{
      if(!live)return;
      editor.current=createEditor(mount,code,language,label,initialWrap,setLine);
      setReady(true);
    }).catch(()=>{if(live)setFailed(true)});
    return ()=>{live=false;editor.current?.destroy();editor.current=null};
  },[code,language,label]);
  useEffect(()=>{
    if(ready&&jump&&(!jump.file||jump.file===file)){
      editor.current?.go(jump.line);
      requestAnimationFrame(()=>root.current?.scrollIntoView({block:"start"}));
    }
  },[jump,ready,file]);
  useEffect(()=>{editor.current?.wrap(wrap)},[wrap]);
  useEffect(()=>{
    if(!ready)return;
    const query=find?value:"",pos=/^:(\d+)$/.exec(query);
    if(pos){editor.current?.go(Number(pos[1]));setCount(0);return}
    const timer=window.setTimeout(()=>{if(query||find){setCount(editor.current?.find(query)||0);setIndex(0)}},query?85:0);
    return ()=>clearTimeout(timer);
  },[value,find,ready]);
  function closeFind(){editor.current?.find("");setValue("");setFind(false)}
  useEffect(()=>{
    if(!full)return;
    const prior=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const nodes=Array.from(document.querySelectorAll<HTMLElement>(".module-shell .v-header,.module-intro,.section-tabs,.hotaru-tree,.hotaru-browser-head"));
    nodes.forEach(n=>n.inert=true);
    editor.current?.refresh();
    return ()=>{document.body.style.overflow=prior;nodes.forEach(n=>n.inert=false);editor.current?.refresh()};
  },[full]);
  useEffect(()=>{
    function key(e:KeyboardEvent|Event){
      if(menu||!root.current?.getClientRects().length||document.querySelector("dialog[open]"))return;
      if("key" in e&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="f"){
        e.preventDefault();setFind(true);requestAnimationFrame(()=>input.current?.select());return;
      }
      if("key" in e&&e.key!=="Escape")return;
      if(find){e.preventDefault();closeFind()}
      else if(full){e.preventDefault();setFull(false)}
    }
    window.addEventListener("keydown",key);
    window.addEventListener("vector-back",key);
    return ()=>{window.removeEventListener("keydown",key);window.removeEventListener("vector-back",key)};
  },[full,find,menu]);
  const copy=async(s:string)=>{
    try{
      await navigator.clipboard.writeText(s);setCopied(true);setMenu(false);
      toast.success(en?"Copied":"Скопировано");setTimeout(()=>setCopied(false),1300);
    }catch{toast.error(en?"Copy failed":"Не удалось скопировать")}
  };
  function cycle(n:number){
    if(!count)return;
    const next=(index+n+count)%count;
    setIndex(next);editor.current?.match(next);
  }
  function changeSize(n:number){
    const size=Math.max(11,Math.min(font+n,21));
    setFont(size);
    try{localStorage.setItem("vector:code-size",String(size))}catch{}
    requestAnimationFrame(()=>editor.current?.refresh());
  }
  const Expand=full?ArrowsInSimpleIcon:ArrowsOutSimpleIcon,Copy=copied?CheckIcon:CopyIcon,Wrap=wrap?TextIndentIcon:TextAlignLeftIcon;
  const heading=en?"Code settings":"Просмотр кода";
  return <section className="code-reader" data-full={full} ref={root} aria-label={label}
    data-capture-back={find||full?"true":undefined} style={{"--code-size":font+"px"} as CSSProperties}>
    <header className="reader-bar">
      <strong title={file}><FileCodeIcon size={20}/><span>{file.split("/").at(-1)}</span></strong>
      <button title={labels[0]} aria-label={labels[0]} aria-pressed={find} onClick={()=>{if(find)closeFind();else{setFind(true);requestAnimationFrame(()=>input.current?.focus())}}}><MagnifyingGlassIcon size={19}/></button>
      <button title={labels[1]} aria-label={labels[1]} aria-pressed={wrap} onClick={()=>{setWrap(!wrap);try{localStorage.setItem("vector:code-wrap",wrap?"0":"1")}catch{}}}><Wrap size={20}/></button>
      <button title={labels[2]} aria-label={labels[2]} onClick={()=>void copy(code)}><Copy size={19}/></button>
      <button title={labels[full?4:3]} aria-label={labels[full?4:3]} onClick={()=>setFull(!full)}><Expand size={20}/></button>
      <button title={labels[5]} aria-label={labels[5]} onClick={()=>setMenu(true)}><DotsThreeIcon weight="bold" size={23}/></button>
    </header>
    {find&&<div className="reader-find">
      <input ref={input} value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();cycle(e.shiftKey?-1:1)}}}
        spellCheck="false" autoComplete="off" maxLength={140} type="text" aria-label={labels[0]} placeholder={en?"Search or :42":"Поиск или :42"}/>
      <span>{/^:\d+$/.test(value)?"L"+line:count?(index+1)+"/"+count:"0"}</span>
      <button disabled={!count} aria-label={en?"Previous":"Назад"} onClick={()=>cycle(-1)}><CaretUpIcon size={19}/></button>
      <button disabled={!count} aria-label={en?"Next":"Далее"} onClick={()=>cycle(1)}><CaretDownIcon size={19}/></button>
      <button onClick={closeFind} aria-label={en?"Close":"Закрыть"}><XIcon size={18}/></button>
    </div>}
    <div className="reader-viewport">
      {!ready&&<pre className="code-fallback">{failed?code:code.slice(0,6000)}</pre>}
      <div className="editor-host" ref={host}/>
    </div>
    <footer><button onClick={()=>{setFind(true);setValue(":"+line);requestAnimationFrame(()=>input.current?.setSelectionRange(1,20))}} aria-label={labels[6]}>L{line}</button>
      <span>{language}</span>
      <a href={raw} target="_blank" rel="noopener nofollow">Raw <ArrowUpRightIcon size={15}/></a>
      <a href={download} data-filename={fileLabel} download><ArrowDownIcon size={16}/>{en?"Download":"Скачать"} .{fileLabel.split(".").at(-1)}</a></footer>
    <ModalPresence open={menu} onClose={()=>setMenu(false)} label={heading}>
      <section className="v-sheet msg-actions">
        <header><h2>{heading}</h2><button className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setMenu(false)}><XIcon size={19}/></button></header>
        <div className="type-control">{en?"Font size":"Размер шрифта"}
          <button className="v-icon" aria-label={en?"Smaller":"Уменьшить"} disabled={font<=11} onClick={()=>changeSize(-1)}><MinusIcon size={17}/></button>
          <b>{font}</b><button className="v-icon" aria-label={en?"Larger":"Увеличить"} disabled={font>=21} onClick={()=>changeSize(1)}><PlusIcon size={17}/></button></div>
        <button onClick={()=>{
          const u=new URL(location.href);u.hash="module-code-L"+line;
          if(bundle)u.searchParams.set("file",file);
          void copy(u.href);
        }}><LinkIcon/>{en?"Copy link to line ":"Ссылка на строку "}{line}</button>
        <button onClick={()=>void copy(editor.current?.selected()||code)}><CopyIcon/>{editor.current?.selected()?(en?"Copy selection":"Скопировать выделенное"):(en?"Copy file":"Скопировать файл")}</button>
      </section>
    </ModalPresence>
  </section>
}
