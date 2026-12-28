"use client";

import { useState } from "react";

type Props = {
  src: string | null | undefined;
  className?: string;
  alt?: string;
  context?: string;
  priority?:boolean;
  index?:number;
};

const categories = [
  /music|sound|radio|song|spotify|yandexmusic|музык|аудио|трек|песн|радио/,
  /gpt|gemini|chatbot|(^|\W)ai\b|qwen|нейросет|нейрон|интеллект/,
  /game|dice|казино|игр[аыоу]|play|шахмат|викторин/,
  /chat|reply|dialog|чат|коммент|ответ|диалог/,
  /install|module|loader|модул|репози|пакет/,
  /image|photo|camera|pic|video|фото|картин|изображ|видео|камер/,
  /telegram|channel|sender|канал|пересыл|отправ/,
  /speed|ping|flash|ускор|скорос|пинг|быстр/,
  /sleep|afk|night|time|часов|ночн|спать|будильник/,
  /convert|encode|link|http|url|перевод|ссылк|форматир/,
  /admin|moder|ban|security|protect|модерац|защит|админ|безопасн/,
  /weather|sun|погод|календар|температур/,
];

function artFor(text: string, context:string) {
  const title=text.toLowerCase();
  const match=categories.findIndex(rule=>rule.test(title));
  if(match>=0)return match;
  const byDescription=categories.findIndex(rule=>rule.test(context.toLowerCase()));
  if(byDescription>=0)return byDescription;
  let hash=0;
  for(const letter of title)hash=(Math.imul(hash,31)+letter.charCodeAt(0))|0;
  return Math.abs(hash)%categories.length;
}

export function bannerURL(src?:string|null,thumb=false) {
  if(!src||src.includes("_fallback.png")||src.includes("/vec404.png"))return null;
  try{
    const url=new URL(src,"https://www.0xvector.lol");
    if(!url.pathname.startsWith("/banners/") || !["www.0xvector.lol","0xvector.lol"].includes(url.hostname))return null;
    if(thumb)url.searchParams.set("size","card");
    return url.pathname+url.search;
  }catch{return null}
}

export function ModuleBanner({src,className="",alt="",context="",priority=false,index}:Props) {
  const url=bannerURL(src,true);
  const [failed,setFailed]=useState("");
  const [loaded,setLoaded]=useState("");
  const art=index??artFor(alt,context);
  const image=url&&url!==failed?url:"/scenes/cover-"+art+".webp";
  return <span className={"cover "+className+(loaded===image?"":" is-loading")} aria-hidden>
    <img className="cover-image" key={image} src={image} alt="" width={640} height={320} decoding="async" loading={priority?"eager":"lazy"}
      fetchPriority={priority?"high":"auto"}
      ref={el=>{if(el?.complete&&el.naturalWidth&&loaded!==image)setLoaded(image)}}
      onLoad={()=>setLoaded(image)} onError={()=>setFailed(image)}/>
  </span>;
}
