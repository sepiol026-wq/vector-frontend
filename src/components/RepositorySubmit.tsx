"use client";
import {useEffect,useState} from "react";
import {GitBranchIcon,CheckCircleIcon,ClockIcon,ArrowUpRightIcon,XIcon,WarningCircleIcon} from "@phosphor-icons/react";
import {ModalPresence} from "./ModalPresence";
import {haptic} from "@/lib/tactile";
import type {Lang} from "@/lib/lang";
type Entry={id:string;repo:string;canonical:string|null;status:string;reason:string|null;accepted_count:number;skipped:number};
const status:Record<string,string[]>={
  queued:["В очереди","Queued"],checking:["Проверяем файлы","Checking files"],importing:["Добавляем в каталог","Importing"],accepted:["Опубликовано","Published"],failed:["Проверка прервалась","Check failed"],rejected:["Не принято","Rejected"],
  duplicate_repo:["Репозиторий уже в каталоге или в очереди","Already listed or queued"],duplicates:["Все модули уже есть в каталоге","All modules are already listed"],framework:["Это целый юзербот","This is a userbot framework"],unsafe:["Нарушена структура архива","Invalid archive layout"],
  module_size:["Модуль больше 50 МиБ","Module exceeds 50 MiB"],invalid_file:["Не читается Python-код или манифест","Invalid Python source or manifest"],
  no_handlers:["В модуле нет обработчиков команд или событий","No command or event handlers"],system:["Только системные модули","Only built-in modules"],
  too_complex:["Превышен бюджет разбора файлов","Parser resource budget exceeded"],no_modules:["Нет подходящих модулей","No supported modules"],unsupported:["Формат не поддерживается","Unsupported format"],unavailable:["Репозиторий недоступен","Repository unavailable"],too_large:["Превышен размер архива","Archive too large"],temporary:["Повтори позже","Try again later"],limit:["Слишком много заявок. Попробуй позже","Try again later"],url:["Укажи ссылку на публичный репозиторий GitHub","Enter a public GitHub repository URL"]};
const working=(i:Entry)=>["queued","checking","importing"].includes(i.status);
export function RepositorySubmit({lang,initial=false}:{lang:Lang;initial?:boolean}){
  const [open,setOpen]=useState(initial),[value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[items,setItems]=useState<Entry[]>([]);
  const en=lang==="en", title=en?"Add repository":"Добавить репозиторий";
  const label=(key:string)=>status[key]?.[en?1:0]??(en?"Try again later":"Попробуй позже");
  const pending=items.some(working);
  useEffect(()=>{
    if(!open)return;
    const c=new AbortController();
    async function read(){if(document.hidden||busy)return;
      try{const res=await fetch("/api/repositories",{cache:"no-store",signal:c.signal});if(res.ok)setItems((await res.json()).items)}catch{}
    }
    void read();
    const t=pending?window.setInterval(read,3000):0;
    return ()=>{c.abort();clearInterval(t)};
  },[open,pending,busy]);
  return <><button type="button" className="v-action ghost submit-repo" onClick={()=>setOpen(true)}><GitBranchIcon size={20}/>{title}</button>
    <ModalPresence open={open} onClose={()=>setOpen(false)} label={title} busy={busy}><section className="v-sheet repo-panel">
      <header><GitBranchIcon size={28}/><h2>{title}</h2><button className="v-icon" aria-label={en?"Close":"Закрыть"} onClick={()=>setOpen(false)}><XIcon size={19}/></button></header>
      <p>{en?"Paste a public GitHub link. We check the default branch and publish unique Heroku and Hotaru modules automatically. Up to 50 MiB per module.":"Вставь ссылку на открытый репозиторий GitHub. Проверим основную ветку и автоматически опубликуем уникальные модули Heroku и Hotaru. До 50 МиБ на модуль."}</p>
      <form onSubmit={async e=>{
        e.preventDefault();if(!value.trim()||busy)return;
        setBusy(true);setError("");
        try{
          const res=await fetch("/api/repositories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:value.trim()})});
          const data=await res.json();
          if(!res.ok){setError(data.error||"temporary");haptic("error");return}
          setItems(rows=>[data.item,...rows]);setValue("");haptic("success");
        }catch{setError("temporary")}finally{setBusy(false)}
      }}>
      <input aria-label="GitHub" autoComplete="url" inputMode="url" autoCapitalize="none" spellCheck={false} required maxLength={400} placeholder="github.com/owner/modules" value={value} onChange={e=>{setValue(e.target.value);setError("")}}/>
      {error&&<span role="alert">{label(error)}</span>}
      <button className="v-action primary" disabled={!value.trim()||busy}>{busy?"…":en?"Check and publish":"Проверить и опубликовать"}<ArrowUpRightIcon size={19}/></button></form>
      {items.length>0&&<h3>{en?"My submissions":"Мои заявки"}</h3>}
      <div aria-live="polite">{items.map(i=>{
        const accepted=i.status==="accepted",Icon=working(i)?ClockIcon:accepted?CheckCircleIcon:WarningCircleIcon;
        return <div key={i.id} className="repo-result" data-active={working(i)}><Icon size={23}/><div><b>{i.canonical||i.repo}</b>
          <small>{label(i.reason||i.status)}{accepted?" · "+i.accepted_count:""}{i.skipped>0?" · "+(en?"Skipped ":"Пропущено ")+i.skipped:""}</small></div>
          {accepted&&<a href={"/developers/"+encodeURIComponent((i.canonical||i.repo).split("/")[0]!)} aria-label={en?"View modules":"К модулям"}><ArrowUpRightIcon size={20}/></a>}</div>
      })}</div>
    </section></ModalPresence>
  </>;
}
