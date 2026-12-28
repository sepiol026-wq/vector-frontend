"use client";

import Link from "next/link";
import {useRef,useState} from "react";
import {ArrowRightIcon,BracketsCurlyIcon,CaretRightIcon,CheckIcon,ClockIcon,FileCodeIcon,
  ScanIcon,ShieldCheckIcon,ShieldSlashIcon,ShieldWarningIcon,SparkleIcon,TranslateIcon,WarningCircleIcon} from "@phosphor-icons/react";
import {toast} from "sonner";
import {AuthRequiredModal} from "./AuthRequiredModal";
import {ScanQuota} from "./ScanQuota";
import {haptic} from "@/lib/tactile";
import {json} from "@/lib/catalog";
import type {Lang} from "@/lib/lang";
import type {HotaruPackageView,ModuleView,SecurityQuota} from "@/lib/module-view";
import "./review.css";

type Check=NonNullable<ModuleView["securityCheck"]>;
type Props={
  owner:string;moduleName:string;platform:string;lang:Lang;canCheck:boolean;
  initialCheck:Check|null;initialQuota:SecurityQuota|null;pkg?:HotaruPackageView|null;
  version:string;page:string;historical:boolean;sourceLength:number;
  onReport:(report:Check)=>void;onCode:(line:number,file?:string)=>void;
};

type SecurityFinding = {
  sev?: string;
  title?: string;
  detail?: string;
  source?: string;
  line?: number;
  col?: number;
  score?: number;
  family?: string;
  conf?: number;
};

type SecurityDetails = {
  label?: string;
  summary?: string;
  static?: {
    risk?: string;
    score?: number;
    family?: string;
    findings?: Partial<Record<"critical" | "warning" | "info", SecurityFinding[]>>;
    stats?: Record<string, number>;
    safe_markers?: string[];
  };
  bundle?: {
    format?: string;
    sha256?: string;
    compressed_size?: number;
    uncompressed_size?: number;
    files?: number;
    code_files?: number;
    code_lines?: number;
    entrypoint?: string | null;
    sdk?: string | null;
    python?: string | null;
    permissions?: string[];
    dependencies?: string[];
    error?: string;
  };
  ai?: {
    available?: boolean;
    reason?: string;
    result?: {
      verdict?: string;
      confidence?: number;
      threat_level?: number;
      family?: string;
      reason?: string;
      indicators?: Array<{ type?: string; description?: string }>;
      kill_chain?: string[];
      obfuscation?: { detected?: boolean; type?: string; depth?: string };
      prompt_injection?: { detected?: boolean; details?: string };
    };
  };
};

const severity=["critical","warning","info"] as const;
type Severity=typeof severity[number];
const riskLevels:Record<string,string>={clean:"Не выявлен",low:"Низкий",medium:"Средний",high:"Высокий",critical:"Критический"};

function ReviewText({text,lang}:{text:string;lang:Lang}){
  const [translated,setTranslated]=useState(""),[active,setActive]=useState(false),[busy,setBusy]=useState(false);
  const en=lang==="en";
  async function translate(){
    if(translated){setActive(!active);return}
    setBusy(true);
    try{
      const data=await json<{translations:Record<string,string>}>("/api/translate",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({texts:[text.slice(0,2000)],lang})});
      if(!data.translations?.[0])throw new Error();
      setTranslated(data.translations[0]);setActive(true);
    }catch{toast.error(en?"Translation unavailable":"Перевод недоступен")}finally{setBusy(false)}
  }
  return <div className="review-text"><p>{active?translated:text}</p>
    {(en?/[А-Яа-яЁё]/:/^[^а-яё]*[a-z]{3}/i).test(text)&&<button disabled={busy} onClick={()=>void translate()}>
      <TranslateIcon size={16}/>{busy?"…":active?(en?"Original":"Оригинал"):(en?"Translate":"Перевести")}</button>}
  </div>
}

export function reviewLabel(check:Check,lang:Lang){
  const en=lang==="en";
  const details=(check.details||{}) as SecurityDetails;
  if(details.bundle?.error)return en?"Package could not be read":"Не удалось прочитать пакет";
  if(check.verdict==="unsafe")return en?"High risk":"Высокий риск";
  if(check.verdict==="suspicious")return en?"Review before installing":"Стоит проверить вручную";
  if(details.static?.findings?.critical?.length||["high","critical"].includes(details.static?.risk||""))return en?"Conflicting results":"Оценки расходятся";
  if(check.ai_failed||!details.ai?.result)return en?"Static analysis only":"Только статический анализ";
  return en?"No obvious threats found":"Явных угроз не найдено";
}

export function ModuleSecurityPanel({owner,moduleName,platform,lang,canCheck,initialCheck,initialQuota,pkg,version,page,historical,onCode,onReport,sourceLength}:Props){
  const en=lang==="en",check=historical?null:initialCheck;
  const [loading,setLoading]=useState(false),[login,setLogin]=useState(false),[failure,setFailure]=useState("");
  const lock=useRef(false);
  const quota=check?.quota??initialQuota;
  const detail=(check?.details||{}) as SecurityDetails;
  const stat=detail.static,ai=detail.ai?.result,stats=stat?.stats||{};
  const findings=stat?.findings||{};
  const conflict=check?.verdict==="safe"&&(!!findings.critical?.length||["high","critical"].includes(stat?.risk||""));
  const incomplete=check?.ai_failed||detail.ai?.available===false;
  const tone=loading?"checking":!check?"idle":conflict||incomplete||detail.bundle?.error?"suspicious":check.verdict;
  const Icon=tone==="idle"||tone==="checking"?ScanIcon:tone==="safe"?ShieldCheckIcon:tone==="unsafe"?ShieldSlashIcon:ShieldWarningIcon;
  const title=historical?(en?"Archived version":"Архивная версия"):loading?(en?"Analyzing the code…":"Анализируем код…"):check?reviewLabel(check,lang):en?"AI code review":"Проверка с ИИ";
  const name:Record<Severity,string>=en?{critical:"Critical",warning:"Warnings",info:"Observations"}:{critical:"Критичные",warning:"Предупреждения",info:"Наблюдения"};
  const inspected=stats.scanned_chars,source=stats.source_chars??sourceLength;
  const limited=pkg?pkg.truncated||pkg.uncompressed_size>8000:source>12000;
  async function start(){
    if(!canCheck){setLogin(true);return}
    if(lock.current)return;
    lock.current=true;setLoading(true);setFailure("");haptic("light");
    try{
      const data=await json<{check:Check}>("/api/modules/"+encodeURIComponent(owner)+"/"+encodeURIComponent(moduleName)+"/security-check?platform="+platform,{method:"POST"});
      if(!data.check)throw new Error();
      onReport(data.check);haptic("success");
    }catch(error){
      if(error instanceof Error&&error.message==="401")setLogin(true);
      else setFailure(error instanceof Error&&error.message==="429"?(en?"Rate limit reached. Try later.":"Лимит запросов исчерпан. Попробуй позже."):(en?"Review failed. Try again.":"Не удалось получить отчёт. Попробуй ещё раз."));
    }finally{lock.current=false;setLoading(false)}
  }
  return <section className="review-grid" data-tone={tone} aria-busy={loading}>
    <div className="review-main v-pane">
      <div className="review-top">
        <div className="review-orbit" aria-hidden="true"><i/><Icon size={48} weight="duotone"/></div>
        <div><small>{platform==="hotaru"?"Hotaru":"Heroku"} · {version||moduleName}{check&&<> · <time dateTime={check.created_at}>{new Date(check.created_at).toLocaleDateString(lang,{timeZone:"UTC"})}</time></>}</small>
          <h2 aria-live="polite">{title}</h2>
          {check&&<p>{incomplete?(en?"AI is temporarily unavailable":"ИИ временно недоступен"):ai?(en?"AI confidence":"Уверенность ИИ")+" "+Math.round(check.confidence)+"%":en?"Saved report":"Сохранённый отчёт"}</p>}
        </div>
      </div>
      {historical?<><p>{en?"Review is available for the latest source.":"Отчёт относится к текущей версии модуля."}</p><Link className="v-action ghost" href={page+"#module-security"}>{en?"Review latest version":"К проверке текущей версии"} <ArrowRightIcon/></Link></>:<>
        {!check?<p>{pkg?(en?"Check the package source, requested permissions and dependencies.":"Проверим исходники пакета, разрешения и зависимости."):(en?"Check imports, external calls and data access. The module is never run.":"Проверим импорты, внешние вызовы и работу с данными без запуска модуля.")}</p>:<>
          {conflict&&<div className="review-alert"><WarningCircleIcon size={21}/>{en?"The model found no clear threat, but the scanner flagged critical patterns. Inspect the highlighted lines.":"Модель не увидела явной угрозы, но в коде есть критические совпадения. Проверь отмеченные строки."}</div>}
          <ReviewText key={check.created_at} text={ai?.reason||check.summary} lang={lang}/>
          {ai?.indicators?.length?<details className="ai-points"><summary>{en?"Model observations":"Что заметила модель"} · {ai.indicators.length}</summary>{ai.indicators.map((p,i)=><p key={i}><b>{p.type}</b> {p.description}</p>)}</details>:null}
          {ai?.obfuscation?.detected&&<p>{en?"Obfuscation":"Обфускация"} · {ai.obfuscation.type}</p>}
          {ai?.prompt_injection?.detected&&<p>{ai.prompt_injection.details||"Prompt injection"}</p>}
        </>}
        {failure&&<div role="alert" className="review-alert">{failure}</div>}
        {(!check||incomplete)&&<button className="v-action primary" disabled={loading||canCheck&&quota?.remaining===0} onClick={start}>
          <SparkleIcon size={20} weight="fill"/>{loading?(en?"Analyzing…":"Идёт проверка…"):check?(en?"Retry AI review":"Повторить анализ ИИ"):en?"Check module":"Проверить модуль"}</button>}
        {check&&<button className="v-action ghost" onClick={()=>onCode(1,pkg?.entrypoint_path||undefined)}><FileCodeIcon size={19}/>{en?"Open code":"Открыть код"}</button>}
      </>}
    </div>
    {!historical&&<aside className="review-aside v-pane">
      <h3><BracketsCurlyIcon size={22}/>{en?"Scope":"Что проверяем"}</h3>
      <dl>
        {stat?.risk&&<div><dt>{en?"Static risk":"Статический риск"}</dt><dd>{en?stat.risk:riskLevels[stat.risk]||stat.risk}</dd></div>}
        {pkg&&<div><dt>{en?"Source files":"Исходники"}</dt><dd>{pkg.code_files} / {pkg.file_count}</dd></div>}
        {[["imports",en?"Imports":"Импорты"],["calls",en?"Calls":"Вызовы"],["commands",en?"Commands":"Команды"]].map(([key,l])=>stats[key!]!==undefined?<div key={key}><dt>{l}</dt><dd>{stats[key!]}</dd></div>:null)}
        <div><dt>{en?"AI context":"Контекст ИИ"}</dt><dd>{(en?"up to ":"до ")+(pkg?"8 000":"12 000")+(en?" chars":" зн.")}</dd></div>
      </dl>
      {pkg&&pkg.permissions.length>0&&<div className="review-perms">{pkg.permissions.map(x=><code key={x}>{x}</code>)}</div>}
      {limited&&<small>{en?"AI reviews an excerpt and the scanner results.":"ИИ получает фрагмент кода и результаты статического анализа."}</small>}
      {inspected!=null&&source>inspected&&<small>{en?"Characters scanned":"Проверено символов"} · {inspected.toLocaleString(lang)} / {source.toLocaleString(lang)}</small>}
      {quota&&<ScanQuota quota={quota} lang={lang}/>}
    </aside>}
    {check&&<div className="evidence v-pane">
      <h2>{en?"Code findings":"Находки в коде"}</h2>
      {severity.map(group=>{
        const rows=findings[group]||[];
        return <details key={group} data-severity={group} open={rows.length>0} onToggle={e=>{if(!rows.length)e.currentTarget.open=false}}>
          <summary><i/>{name[group]}<b>{rows.length}</b>{rows.length?<CaretRightIcon/>:<CheckIcon/>}</summary>
          {rows.map((r,i)=>{
            const file=pkg?.files.find(f=>f.path===r.source&&f.content!==null);
            const canJump=!!r.line&&r.source!=="bundle"&&(!pkg||!!file);
            return <button key={i} disabled={!canJump} onClick={()=>onCode(r.line!,file?.path)}>
              <span><b>{r.title}</b>{r.detail&&<small>{r.detail}</small>}{canJump&&<code>{file?.path||moduleName+(platform==="hotaru"?".hmod":".py")} · L{r.line}</code>}</span>
              {canJump&&<ArrowRightIcon/>}
            </button>;
          })}
        </details>
      })}
    </div>}
    {login&&<AuthRequiredModal title={en?"Sign in":"Войти через Telegram"} description={en?"Sign in to request a review.":"Войди, чтобы запустить проверку."} lang={lang} onClose={()=>setLogin(false)}/>}
  </section>
}
