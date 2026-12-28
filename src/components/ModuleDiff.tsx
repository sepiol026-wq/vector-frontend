"use client";

import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowRightIcon,ArrowsClockwiseIcon,CaretDownIcon,CaretUpIcon,CheckIcon,ClockCounterClockwiseIcon,CodeIcon,CopyIcon,GitDiffIcon,LinkIcon,TextAlignLeftIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import type {Lang} from "@/lib/lang";
import type {ModuleView} from "@/lib/module-view";
import type {DiffResult} from "@/lib/diff";
import {json} from "@/lib/catalog";
import "./releases.css";

type Props={data:ModuleView;lang:Lang;rev:number|null;base:number|null;page:string;api:string;onSource:()=>void};
type Release={no:number;version:string;time:string;hash:string;log:string|null;size:number;lines:number};
const versionLabel=(s:string)=>s&&s!=="Unknown"?s.replace(/^v?(?=\d)/i,"v"):"";
function ReleaseDate({value,lang}:{value:string;lang:Lang}){
  return <time dateTime={value}>{new Intl.DateTimeFormat(lang,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value))}</time>
}
function ReleaseCode({release,rev,href,onSource,en}:{release:Release;rev:number;href:string;onSource:()=>void;en:boolean}){
  const label=<><CodeIcon size={18}/>{en?"Code":"Код"}</>;
  return rev===release.no?<button className="version-code" onClick={onSource}>{label}</button>:<Link prefetch={false} href={href} className="version-code">{label}</Link>
}

function Comparison({url,permalink,lang}:{url:string;permalink:string;lang:Lang}){
  const en=lang==="en", [diff,setDiff]=useState<DiffResult>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
  const [wrap,setWrap]=useState(true),[current,setCurrent]=useState(0),[copied,setCopied]=useState(false);
  const frame=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    json<DiffResult>(url,{signal:controller.signal}).then(d=>{if(!controller.signal.aborted)setDiff(d)})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[url,retry]);
  const cycle=(step:number)=>{
    const count=diff?.hunks.length||0;
    if(!count||!frame.current)return;
    const i=(current+step+count)%count;
    const node=frame.current.children[i] as HTMLElement;
    frame.current.scrollTop=node.offsetTop;
    setCurrent(i);
  };
  if(failed)return <button className="release-retry" onClick={()=>{setFailed(false);setRetry(i=>i+1)}}><ArrowsClockwiseIcon size={20}/>{en?"Try again":"Сравнить ещё раз"}</button>;
  if(!diff)return <div className="release-wait" role="status" aria-label={en?"Comparing":"Сравниваем версии"}><i/><i/><i/><i/></div>;
  const n=diff.hunks.length;
  return <>
    <div className="release-tools">
      <div className="delta" aria-live="polite"><b>+{diff.add}</b><b>−{diff.remove}</b></div>
      {n>1&&<div className="diff-step">
        <button aria-label={en?"Previous change":"Предыдущее изменение"} onClick={()=>cycle(-1)}><CaretUpIcon/></button>
        <span>{current+1}/{n}</span>
        <button aria-label={en?"Next change":"Следующее изменение"} onClick={()=>cycle(1)}><CaretDownIcon/></button>
      </div>}
      <button aria-pressed={wrap} title={en?"Wrap lines":"Перенос строк"} aria-label={en?"Wrap lines":"Перенос строк"} onClick={()=>setWrap(v=>!v)}><TextAlignLeftIcon/></button>
      <button aria-label={en?"Copy comparison link":"Скопировать ссылку на сравнение"} onClick={async()=>{
        try{await navigator.clipboard.writeText(new URL(permalink,location.href).href);setCopied(true);toast.success(en?"Link copied":"Ссылка скопирована");setTimeout(()=>setCopied(false),1400)}
        catch{toast.error(en?"Copy failed":"Не удалось скопировать ссылку")}
      }}>{copied?<CheckIcon/>:<LinkIcon/>}</button>
    </div>
    {diff.truncated&&<p className="release-note">{en?"The comparison is too large to show completely.":"Изменений много. Видна только часть сравнения."}</p>}
    {n>0?<div className="diff-reader" tabIndex={0} aria-label={en?"Source changes":"Изменения кода"} data-wrap={wrap} ref={frame}>
      {diff.hunks.map((h,i)=><section className="diff-block" key={i}>
        <h4>{h.header}</h4>
        {h.rows.map((row,j)=><div className="diff-line" key={j} data-kind={row.type}>
          <div aria-hidden="true"><span>{row.oldNum}</span><span>{row.newNum}</span><b>{row.type==="add"?"+":row.type==="remove"?"−":" "}</b></div>
          <code>{row.parts?.length?row.parts.map((p,k)=>p.changed?<mark key={k}>{p.text}</mark>:p.text):row.text||" "}</code>
        </div>)}
      </section>)}
    </div>:!diff.truncated?<p className="release-note">{en?"The source code is identical.":"Исходный код совпадает."}</p>:null}
  </>;
}

export function ModuleDiff({data,lang,rev,base,page,api,onSource}:Props){
  const {targetModule:m,revisions,hotaruPackage:pkg}=data, en=lang==="en";
  const history:Release[]=revisions.map(r=>({
    no:r.revision_no,version:r.version||"",time:r.created_at,hash:r.source_hash,
    log:r.changelog,size:r.raw_code_size??r.raw_code.length,lines:r.raw_code?r.raw_code.split("\n").length:0
  }));
  const latest:Release={no:0,version:m.version,time:m.updated_at,hash:m.source_hash,log:m.changelog,
    size:m.raw_code_size??m.raw_code.length,lines:m.raw_code.split("\n").length};
  const all=[latest,...history];
  const [from,setFrom]=useState(base??history.find(r=>r.no!==rev)?.no??rev??0);
  const [to,setTo]=useState(rev&&base!==rev&&(base||history.length>1)?rev:0);
  const view=useRef<HTMLElement>(null);
  const name=(r:Release)=>[versionLabel(r.version),r.no?"#"+r.no:en?"Latest":"Текущая"].filter(Boolean).join(" · ");
  const bytes=(n:number)=>Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(n/1024)+(en?" KB":" КБ");
  const source=(n:number)=>page+(n?"&rev="+n:"")+"#module-code";
  const route=api+"/diff?platform="+m.platform+"&base="+from+(to?"&head="+to:"");
  const url=page+"&diff="+from+(to?"&rev="+to:"")+"#module-versions";
  const compare=(no:number)=>{
    setFrom(no);setTo(0);view.current?.scrollIntoView({block:"start"});
  };
  async function copy(hash:string){
    try{await navigator.clipboard.writeText(hash);toast.success(en?"Hash copied":"Хеш скопирован")}
    catch{toast.error(en?"Copy failed":"Не удалось скопировать")}
  }
  return <div className="release-layout" data-single={!history.length}>
    <section className="releases v-pane">
      <h2><ClockCounterClockwiseIcon size={24}/>{en?"Version history":"История версий"}</h2>
      <ol>
        {all.map(item=>{
          const active=item.no===(rev||0);
          const title=versionLabel(item.version);
          const bundle=active?pkg:null;
          return <li key={item.no} data-selected={active}>
            <div className="release-name"><h3>{title||(item.no?"#"+item.no:en?"Latest version":"Текущая версия")}</h3>
              {!!title&&!!item.no&&<small>#{item.no}</small>}
              {!item.no&&!!title&&<span>{en?"Latest":"Текущая"}</span>}
              {active&&!!rev&&<span>{en?"Open":"Открыта"}</span>}
            </div>
            <div className="release-meta">
              <ReleaseDate value={item.time} lang={lang}/>
              <span>{bytes(bundle?.compressed_size??item.size)}</span>
              {!!(bundle?.code_lines??item.lines)&&<span>{(bundle?.code_lines??item.lines).toLocaleString(lang)} {en?"lines":"стр."}</span>}
            </div>
            {item.log?.trim()&&<p>{item.log.trim()}</p>}
            <div className="release-actions">
              <ReleaseCode release={item} rev={rev??0} href={source(item.no)} onSource={onSource} en={en}/>
              {item.no>0&&<button onClick={()=>compare(item.no)}><GitDiffIcon size={17}/>{en?"Compare":"Сравнить"}</button>}
              <button className="hash-copy" title={bundle?.sha256||item.hash} aria-label={en?"Copy SHA-256":"Скопировать SHA-256"} onClick={()=>void copy(bundle?.sha256||item.hash)}>{(bundle?.sha256||item.hash).slice(0,8)}<CopyIcon size={15}/></button>
            </div>
          </li>;
        })}
      </ol>
      {!history.length&&<p className="release-note">{en?"Only one version has been saved. When the source changes, you’ll see a line-by-line comparison here.":"Пока сохранена одна версия. После обновления здесь появится построчное сравнение кода."}</p>}
    </section>
    {!!history.length&&<section className="release-compare v-pane" ref={view}>
      <h2><GitDiffIcon size={24}/>{en?"Compare code":"Сравнение кода"}</h2>
      <div className="compare-select">
        <select aria-label={en?"From version":"Исходная версия"} value={from} onChange={e=>{
          const n=Number(e.target.value);if(to===n)setTo(0);setFrom(n)
        }}>{history.map(r=><option key={r.no} value={r.no}>{name(r)}</option>)}</select>
        <ArrowRightIcon size={19}/>
        <select aria-label={en?"To version":"Сравнить с версией"} value={to} onChange={e=>setTo(Number(e.target.value))}>
          {all.map(r=><option key={r.no} value={r.no} disabled={r.no===from}>{name(r)}</option>)}
        </select>
      </div>
      {from!==to?<Comparison key={route} url={route} permalink={url} lang={lang}/>:<p className="release-note">{en?"Select different versions.":"Выбери разные версии."}</p>}
    </section>}
  </div>;
}
