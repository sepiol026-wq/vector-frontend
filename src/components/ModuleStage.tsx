"use client";
import Link from "next/link";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {ArrowDownIcon,ArrowRightIcon,ArrowUpRightIcon,ChatCircleDotsIcon,ClockCounterClockwiseIcon,
  CodeIcon,CopyIcon,FileCodeIcon,GitBranchIcon,LightningIcon,MagnifyingGlassIcon,ShareNetworkIcon,
  ShieldCheckIcon,TerminalWindowIcon,TranslateIcon,XIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {authorName,describe,json,platformLabel,prettyName} from "@/lib/catalog";
import {parseTags} from "@/lib/tags";
import {haptic} from "@/lib/tactile";
import type {Lang} from "@/lib/lang";
import type {ModuleView,ModuleCommand} from "@/lib/module-view";
import {Liquid} from "./Liquid";
import {OfficialBadge} from "./OfficialBadge";
import {ModuleBanner} from "./ModuleBanner";
import {InstallButton} from "./InstallButton";
import {AddToCollectionButton} from "./AddToCollectionButton";
import {ModuleRatingPanel} from "./ModuleRatingPanel";
import {ModuleComments} from "./ModuleComments";
import {CommandCopy} from "./ModuleSections";
import {ModuleDiff} from "./ModuleDiff";
import {HotaruSourceBrowser} from "./HotaruSourceBrowser";
import {ModuleSecurityPanel,reviewLabel} from "./ModuleSecurityPanel";
import {TagLink} from "./TagLink";
import CodeBlock,{loadEditor} from "./CodeBlock";

const sections=[
  ["commands","Обзор","Overview",TerminalWindowIcon],
  ["code","Код","Source",CodeIcon],
  ["versions","Версии","Versions",ClockCounterClockwiseIcon],
  ["security","Проверка","Review",ShieldCheckIcon],
  ["comments","Чат","Chat",ChatCircleDotsIcon],
] as const;
function tabFor(hash:string){
  if(hash.startsWith("#comment-"))return 4;
  if(hash.startsWith("#module-code"))return 1;
  if(hash==="#module-revisions")return 2;
  return sections.findIndex(([id])=>hash==="#module-"+id);
}
function commandName(c:ModuleCommand){return c.is_placeholder?"{"+c.cmd+"}":c.is_inline?"@bot "+c.cmd:c.cmd.startsWith(".")?c.cmd:"."+c.cmd}
const version=(s:string)=>/^v/i.test(s)?s:"v"+s;
export function byteLabel(n:number,lang:Lang){
  const u=n>=1048576?2:n>=1024?1:0;
  return Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(n/1024**u)+" "+(lang==="en"?["B","KB","MB"]:["Б","КБ","МБ"])[u];
}
async function share(url:string,title:string,en:boolean){
  try{
    if(navigator.share&&navigator.maxTouchPoints){await navigator.share({title,url});return}
    await navigator.clipboard.writeText(url);
    haptic("success");toast.success(en?"Link copied":"Ссылка скопирована");
  }catch(e){if(!(e instanceof Error&&e.name==="AbortError"))toast.error(en?"Could not share":"Не удалось поделиться")}
}

type Props={data:ModuleView;lang:Lang;rev:number|null;base:number|null};
export function ModuleStage({data,lang,rev,base}:Props){
  const en=lang==="en";
  const {targetModule:m,user,hotaruPackage:pkg,securityQuota,securityCheck}=data;
  const platform=m.platform==="hotaru"?"hotaru":"heroku",extension=platform==="hotaru"?".hmod":".py";
  const owner=m.source_owner, name=prettyName(m),path=encodeURIComponent(owner)+"/"+encodeURIComponent(m.name);
  const api="/api/modules/"+path,endpoint=api+"?platform="+platform;
  const initial=base?2:rev?1:0;
  const [selected,setSelected]=useState(initial);
  const [seen,setSeen]=useState(()=>new Set([initial]));
  const [count,setCount]=useState(data.total??data.comments?.length??0);
  const [needle,setNeedle]=useState(""),[translating,setTranslating]=useState(false);
  const [translated,setTranslated]=useState<string[]|null>(null),[showTranslation,setShowTranslation]=useState(false);
  const [report,setReport]=useState(securityCheck);
  const [jump,setJump]=useState<{line:number;file?:string}>();
  const nav=useRef<HTMLDivElement>(null);
  const titleRef=useRef<HTMLElement>(null);
  const page="/modules/"+path+"/source?platform="+platform;
  const current=data.revisions.find(r=>r.revision_no===rev);
  const source=current?.raw_code??m.raw_code;
  const file=api+"/source/"+encodeURIComponent(data.sourceToken);
  const query="?platform="+platform+(rev?"&rev="+rev:"");
  const download=file+"/download"+query,raw=file+"/raw"+query;
  const command=(pkg||platform==="hotaru"?"ld ":"dlm ")+"https://www.0xvector.lol"+api+"/source/raw?platform="+platform;
  const description=describe({description:m.description,locales:typeof m.locales==="object"&&!Array.isArray(m.locales)?m.locales:null},lang);
  const size=byteLabel(pkg?.compressed_size??current?.raw_code_size??m.raw_code_size??source.length,lang);
  const lines=pkg?.code_lines??(source?source.split("\n").length:0);
  const tags=parseTags(m.tags);
  const commands=useMemo(()=>m.commands.map((c,i)=>({
    name:commandName(c),desc:showTranslation&&translated?.[i+1]||(!en&&c.desc_ru)||c.desc,inline:c.is_inline
  })),[m.commands,en,showTranslation,translated]);
  const filtered=commands.filter(c=>(c.name+" "+c.desc).toLowerCase().includes(needle.trim().toLowerCase()));
  const translate=async()=>{
    if(translated){setShowTranslation(!showTranslation);return}
    setTranslating(true);
    try{
      const texts=user?[description,...commands.map(c=>c.desc)]:[description];
      const result:string[]=[];
      for(let i=0;i<texts.length;i+=5){
        const group=texts.slice(i,i+5).map(t=>t?.trim().slice(0,1000)||"—");
        const response=await json<{translations:Record<string,string>}>("/api/translate",{method:"POST",
          headers:{"Content-Type":"application/json"},body:JSON.stringify({texts:group,lang})});
        result.push(...group.map((t,i)=>response.translations[String(i)]||t));
      }
      setTranslated(result);setShowTranslation(true);
    }catch{toast.error(en?"Translation unavailable":"Перевод недоступен")}finally{setTranslating(false)}
  };
  const open=useCallback((index:number,write=true,scroll=true)=>{
    setSelected(index);
    setSeen(s=>s.has(index)?s:new Set([...s,index]));
    if(write)history.replaceState(history.state,"","#module-"+sections[index]![0]);
    if(scroll)requestAnimationFrame(()=>{
      if(write&&index===4)return;
      const el=nav.current;
      if(!el)return;
      const top=parseFloat(getComputedStyle(el).top)||0;
      const dy=(el.parentElement?.getBoundingClientRect().top??top)-top;
      if(index===0&&write){window.scrollTo({top:0,behavior:"instant"});return}
      if(dy<0||!write||dy>innerHeight*.32)window.scrollBy({top:dy,behavior:"instant"});
    });
  },[]);
  useLayoutEffect(()=>{
    function sync(){
      const hash=location.hash;
      const tab=tabFor(hash);
      if(tab<0)return;
      const line=/^#module-code-L(\d+)/.exec(hash);
      if(line)setJump({line:Number(line[1]),file:new URLSearchParams(location.search).get("file")||undefined});
      open(tab,false,tab!==4);
    }
    sync();
    window.addEventListener("hashchange",sync);window.addEventListener("popstate",sync);
    return ()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("popstate",sync)};
  },[open]);
  useEffect(()=>{
    const back=(event:Event)=>{
      if(event.defaultPrevented||!selected)return;
      if(document.activeElement?.matches("input,textarea")){
        (document.activeElement as HTMLElement).blur();event.preventDefault();return;
      }
      if(document.querySelector("[data-capture-back]"))return;
      event.preventDefault();
      if(rev){location.assign(page);return}
      open(0);
    };
    window.addEventListener("vector-back",back);
    return ()=>window.removeEventListener("vector-back",back);
  },[selected,open,rev,page]);
  useEffect(()=>{
    // Warm the editor after the first frame without parsing the module on the main thread.
    const idle=window.setTimeout(()=>void loadEditor().catch(()=>{}),380);
    return ()=>clearTimeout(idle);
  },[]);
  const toCode=(line:number,file?:string)=>{
    const target=new URL(location.href);
    if(file)target.searchParams.set("file",file);else target.searchParams.delete("file");
    target.hash="module-code-L"+line;
    history.replaceState(history.state,"",target);
    setJump({line,file});open(1,false);
  };
  const props={owner,moduleName:m.name,platform,lang} as const;
  return <div className="module-stage" data-section={sections[selected]![0]}>
    <section className="module-intro" ref={titleRef}>
      <div className="module-picture">
        <ModuleBanner src={m.banner} alt={name} context={description} priority/>
        <button className="v-icon share-control" aria-label={en?"Share module":"Поделиться модулем"} onClick={()=>void share(location.origin+page,name,en)}><ShareNetworkIcon size={20}/></button>
      </div>
      <div className="module-title">
        <div className="module-meta">
          <span data-system={platform}><i/>{platformLabel(platform)}</span>
          <button onClick={()=>open(2)}>{version(m.version)} <ClockCounterClockwiseIcon size={15}/></button>
          <span>{size}</span>
        </div>
        <h1>{name}</h1>
        <div className="author-record"><Link prefetch={false} href={"/developers/"+encodeURIComponent(owner)}>
          {authorName(m)}{data.officialDeveloper&&<OfficialBadge size={19} title={en?"Verified author":"Подтверждённый автор"}/>}<ArrowUpRightIcon size={14}/></Link>
          <time dateTime={m.updated_at}>{new Date(m.updated_at).toLocaleDateString(lang,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}</time>
        </div>
        {description&&<p className="module-description">{(showTranslation&&translated?.[0]||description).replace(/https?:\/\/(?:www\.)?0xvector\.lol\/?$/,"").trim()}</p>}
        <div className="primary-tools" id="module-install">
          <InstallButton {...props} dlCommand={command} loggedIn={!!user}/>
          <AddToCollectionButton {...props} saved={data.saved}/>
          <a className="v-icon file-download" href={download} download data-filename={name+extension} aria-label={(en?"Download ":"Скачать ")+extension} title={(en?"Download ":"Скачать ")+extension}><ArrowDownIcon size={19}/></a>
        </div>
        <div className="module-social">
          <ModuleRatingPanel {...props} initial={data.ratingSummary}/>
          <button onClick={()=>open(4)} aria-label={en?"Discussion":"Обсуждение"}><ChatCircleDotsIcon size={20}/>{count}</button>
          <button className="translate-module" onClick={()=>void translate()} disabled={translating}><TranslateIcon size={18}/>{translating?"…":showTranslation?(en?"Original":"Оригинал"):(en?"Translate":"Перевести")}</button>
        </div>
      </div>
    </section>
    <div className="module-body">
      <div ref={nav} role="tablist" aria-label={en?"Module sections":"Разделы модуля"} className="section-tabs v-glass">
        <Liquid index={selected}/>
        {sections.map(([key,ru,eng,Icon],i)=><button type="button" key={key} role="tab" id={"tab-"+key} aria-controls={"module-"+key}
          aria-selected={i===selected} tabIndex={i===selected?0:-1}
          onClick={()=>open(i)} onKeyDown={e=>{
            const n=sections.length;
            const target=({ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1} as Record<string,number>)[e.key];
            if(target===undefined)return;
            e.preventDefault();open(target);document.getElementById("tab-"+sections[target]![0])?.focus({preventScroll:true});
          }}><Icon size={20} weight={i===selected?"fill":"regular"}/><span>{en?eng:ru}</span></button>)}
      </div>
      {sections.map(([key],i)=><div key={key} className="section-view" role="tabpanel" aria-labelledby={"tab-"+key} id={"module-"+key} hidden={i!==selected}>
        {!seen.has(i)?null:i===0?
          <div className="overview-deck">
            <section className="commands-panel v-pane">
              <header><h2>{en?"Commands":"Команды"} <span>{commands.length}</span></h2>
                {commands.length>4&&<label className="command-search"><MagnifyingGlassIcon size={18}/><input type="search" aria-label={en?"Search commands":"Поиск команд"} placeholder={en?"Find":"Найти"} value={needle} onChange={e=>setNeedle(e.target.value)}/></label>}
              </header>
              {filtered.map((c,i)=><div className="command-item" key={c.name+i}><div><code>{c.name}</code>{c.inline&&<b>inline</b>}<p>{c.desc||(en?"No description":"Без описания")}</p></div><CommandCopy lang={lang} value={c.name}/></div>)}
              {!filtered.length&&<p className="command-empty">{needle?(en?"No matches":"Совпадений нет"):(en?"No commands listed":"Команды не указаны")}</p>}
            </section>
            <aside className="module-info">
              <button className="scan-call v-pane" onClick={()=>open(3)}>
                <span className="scan-call-icon"><ShieldCheckIcon size={33} weight="duotone"/></span>
                <span><b>{report?(en?"View report":"Отчёт проверки"):(en?"Review with AI":"Проверить с ИИ")}</b>
                  <small>{report?reviewLabel(report,lang):pkg?(en?"Code and permissions":"Код и разрешения"):(en?"Inspect the source code":"Анализ исходного кода")}</small></span><ArrowRightIcon size={20}/></button>
              <section className="manifest-panel v-pane">
                <h2>{en?"Details":"О модуле"}</h2>
                <dl>
                  <div><dt>{en?"Class":"Класс"}</dt><dd>{m.class_name}</dd></div>
                  {pkg&&<><div><dt>Hotaru SDK</dt><dd>{pkg.sdk||"—"}</dd></div>
                  <div><dt>{en?"Files":"Файлы"}</dt><dd>{pkg.file_count}</dd></div></>}
                  <div><dt>{en?"Source":"Исходник"}</dt><dd><button onClick={()=>open(1)}>{lines?lines.toLocaleString(lang)+(en?" lines":" стр."):size}<ArrowUpRightIcon size={14}/></button></dd></div>
                  <div><dt>{en?"Dependencies":"Зависимости"}</dt><dd>{m.dependencies.join(", ")||(en?"None":"Нет")}</dd></div>
                </dl>
                {!!tags.length&&<div className="manifest-tags">{tags.map((tag,i)=><TagLink tag={tag} index={i} key={tag}/>)}</div>}
              </section>
            </aside>
          </div>:i===1?
          <div className="module-code">
            {current&&<div className="past-source"><ClockCounterClockwiseIcon size={19}/>{en?"Archive":"Архив"} · {version(current.version)} · #{rev} <Link href={page+"#module-code"}>{en?"Latest":"К текущей"}</Link></div>}
            {pkg?<HotaruSourceBrowser pkg={pkg} moduleName={m.name} lang={lang} jump={jump} raw={raw} download={download}/>:
              <CodeBlock code={source} language="python" file={name+extension} label={m.name} lang={lang} raw={raw} download={download} jump={jump}/>}
          </div>:i===2?
          <ModuleDiff data={data} lang={lang} rev={rev} base={base} page={page} api={api} onSource={()=>open(1)}/>:i===3?
          <ModuleSecurityPanel {...props} sourceLength={m.raw_code.length||m.raw_code_size||0} initialCheck={report} initialQuota={data.securityQuota} canCheck={!!user} pkg={pkg} onReport={setReport} onCode={toCode} version={m.version} page={page} historical={!!rev}/>:
          <ModuleComments url={endpoint} lang={lang} me={user} initial={{comments:data.comments||[],more:!!data.more,total:count}} active={selected===4} updateCount={setCount}/>}
      </div>)}
    </div>
  </div>
}
