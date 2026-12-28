"use client";
import {useEffect,useRef,useState} from "react";
import {ImageIcon,ImageSquareIcon,TrashSimpleIcon,PlusIcon} from "@phosphor-icons/react";
import type {Collection,CollectionInput,CoverUpload} from "@/lib/catalog";
import type {Lang} from "@/lib/lang";
import "./collection-cover.css";

const errors:Record<string,[string,string]>={
  banner_size:["Выбери файл до 8 МБ. Для длинной анимации сократи число кадров.","Choose a file up to 8 MB. Try fewer animation frames."],
  banner_format:["Подойдут PNG, JPEG, GIF и WebP.","Choose a PNG, JPEG, GIF or WebP."],
  banner_pixels:["Слишком большое разрешение или много кадров. Уменьши картинку или анимацию.","The resolution or frame count is too high."],
  banner_request:["Прикрепи одно изображение.","Attach a single image."],
  banner_broken:["Файл повреждён или имеет неподдерживаемый формат.","The file is damaged or unsupported."],
  banner_busy:["Сервер обрабатывает другие обложки. Повтори через несколько секунд.","Server is processing other images. Please retry in a few seconds."],
};
function message(lang:Lang,key:string){
  return errors[key]?.[lang==="en"?1:0]??(lang==="en"?"Unable to save collection":"Не удалось сохранить коллекцию");
}

export async function saveCollection({upload,...data}:CollectionInput,lang:Lang,slug?:string):Promise<Collection>{
  let body:BodyInit;
  const headers:Record<string,string>={};
  if(upload===undefined){headers["Content-Type"]="application/json";body=JSON.stringify(data)}
  else{
    const form=new FormData();
    form.set("data",JSON.stringify(data));
    if(upload===null)form.set("remove_banner","true");
    else {form.set("banner",upload.image,"cover");form.set("focus",String(upload.focus))}
    body=form;
  }
  const res=await fetch("/api/collections"+(slug?"/"+encodeURIComponent(slug):""),{method:slug?"PATCH":"POST",cache:"no-store",headers,body});
  const result=await res.json().catch(()=>({}));
  if(!res.ok||!result.collection)throw new Error(message(lang,result.error||(res.status===413?"banner_size":"")));
  return result.collection;
}

export function coverUrl(slug:string,version:string,card=false){
  return "/api/collections/"+encodeURIComponent(slug)+"/banner?v="+encodeURIComponent(version)+(card?"&size=card":"");
}

type Props={lang:Lang;current?:string;file?:CoverUpload|null;onChange:(file:CoverUpload|null|undefined)=>void;onReading:(reading:boolean)=>void;disabled?:boolean};
export function CollectionCover({lang,current,file,onChange,onReading,disabled}:Props){
  const input=useRef<HTMLInputElement>(null),order=useRef(0);
  const [preview,setPreview]=useState<string>(),[error,setError]=useState("");
  const [hover,setHover]=useState(false),[reading,setReading]=useState(false);
  const en=lang==="en",source=file?preview:file===null?undefined:current;
  const image=file?.image;
  useEffect(()=>()=>{order.current++;onReading(false)},[onReading]);
  useEffect(()=>{
    if(!image){setPreview(undefined);return}
    const url=URL.createObjectURL(image);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[image]);
  async function pick(candidate?:File){
    if(!candidate||disabled)return;
    const token=++order.current;
    setError("");setReading(true);onReading(true);
    try{
      if(candidate.size>8*1024*1024)throw new Error("banner_size");
      const b=new Uint8Array(await candidate.slice(0,12).arrayBuffer());
      const prefix=String.fromCharCode(...b);
      const format=prefix.startsWith("\x89PNG\r\n\x1a\n")?"png":prefix.startsWith("\xff\xd8\xff")?"jpeg":
        /^GIF8[79]a/.test(prefix)?"gif":prefix.startsWith("RIFF")&&prefix.endsWith("WEBP")?"webp":"";
      if(!format)throw new Error("banner_format");
      const f=new File([candidate],"cover."+format,{type:"image/"+format});
      const tmp=URL.createObjectURL(f);
      const probe=new Image();
      try{
        probe.src=tmp;
        await probe.decode().catch(()=>{throw new Error("banner_broken")});
        if(!probe.naturalWidth||probe.naturalWidth*probe.naturalHeight>34_000_000||Math.max(probe.naturalWidth,probe.naturalHeight)>8192)throw new Error("banner_pixels");
      }finally{URL.revokeObjectURL(tmp)}
      const ratio=probe.naturalWidth/probe.naturalHeight;
      if(token===order.current)onChange({image:f,focus:50,axis:Math.abs(ratio-2.5)<.02?null:ratio>2.5?"x":"y"});
    }catch(err){
      if(token===order.current)setError(message(lang,err instanceof Error?err.message:"banner_broken"));
    }finally{if(token===order.current){setReading(false);onReading(false)}}
  }
  return <div className="cover-picker" data-drag={hover} aria-busy={reading}
    onDragOver={e=>{e.preventDefault();setHover(true)}} onDragLeave={()=>setHover(false)}
    onDrop={e=>{e.preventDefault();setHover(false);void pick(e.dataTransfer.files[0])}}>
    <input disabled={disabled||reading} type="file" accept="image/gif,image/jpeg,image/png,image/webp,.gif,.png,.jpg,.jpeg,.webp" hidden ref={input}
      onChange={e=>{void pick(e.target.files?.[0]);e.target.value=""}}/>
    <button className="cover-pick" type="button" disabled={disabled||reading} onClick={()=>input.current?.click()} data-preview={!!source}>
      {source?<><img src={source} alt="" draggable="false" style={{objectPosition:`${file?.focus??50}% ${file?.focus??50}%`}}/><span><ImageIcon size={18}/>{en?"Replace":"Заменить"}</span></>:
        <><i><ImageSquareIcon weight="duotone" size={27}/></i>
          <span><b>{reading?(en?"Checking…":"Проверяем…"):en?"Add a cover":"Добавить обложку"}</b>
            <small>GIF, PNG, JPG/JPEG, WebP · {en?"8 MB":"до 8 МБ"}</small></span><PlusIcon size={20}/></>}
    </button>
    {source&&<button type="button" disabled={disabled||reading} className="clear-cover" onClick={()=>{onChange(current?null:undefined);setError("")}} aria-label={en?"Remove cover":"Убрать обложку"}><TrashSimpleIcon size={20}/></button>}
    {file?.axis&&<label className="cover-focus">
      <span>{file.axis==="x"?(en?"Left":"Левее"):(en?"Top":"Выше")}</span>
      <input type="range" min="0" max="100" step="1" value={file.focus} disabled={disabled||reading}
        aria-label={en?"Adjust cover crop":"Положение обложки"}
        onChange={event=>onChange({...file,focus:event.target.valueAsNumber})}/>
      <span>{file.axis==="x"?(en?"Right":"Правее"):(en?"Bottom":"Ниже")}</span>
    </label>}
    {current&&file!==undefined&&<button type="button" disabled={disabled||reading} className="undo-cover" onClick={()=>{onChange(undefined);setError("")}}>{en?"Revert cover":"Вернуть предыдущую обложку"}</button>}
    {error&&<small role="alert">{error}</small>}
  </div>
}

export function CollectionHeroImage({slug,banner}:{slug:string;banner:NonNullable<Collection["banner"]>}){
  const [still,setStill]=useState(false);
  useEffect(()=>{
    const update=()=>setStill(document.documentElement.dataset.motion==="off"||document.hidden);
    update();
    window.addEventListener("vector-preferences",update);document.addEventListener("visibilitychange",update);
    return ()=>{window.removeEventListener("vector-preferences",update);document.removeEventListener("visibilitychange",update)};
  },[]);
  const preview=coverUrl(slug,banner.version,true);
  return <picture className="collection-landscape">
    <source media="(prefers-reduced-motion: reduce)" srcSet={preview}/>
    <img alt="" fetchPriority="high" src={still&&banner.animated?preview:coverUrl(slug,banner.version)}/>
  </picture>
}
