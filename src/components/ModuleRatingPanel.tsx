"use client";
import { useEffect, useState } from "react";
import { ThumbsUpIcon, ThumbsDownIcon } from "@phosphor-icons/react";
import { haptic } from "@/lib/tactile";
import { toast } from "sonner";
import { AuthRequiredModal } from "./AuthRequiredModal";
import { json, type Platform, type Vote } from "@/lib/catalog";
import type { Lang } from "@/lib/lang";

export type RatingState={likes:number;dislikes:number;userAction:Vote|null};
type Props={owner:string;moduleName:string;initial:RatingState;lang?:Lang;platform?:Platform;small?:boolean};
export function ModuleRatingPanel({owner,moduleName,initial,lang="ru",platform="heroku",small}:Props){
  const [rating,setRating]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [login,setLogin]=useState(false);
  const en=lang==="en";
  const key=platform+"/"+owner+"/"+moduleName;
  useEffect(()=>{
    const receive=(event:Event)=>{
      const updated=(event as CustomEvent).detail;
      if(updated.key===key)setRating(updated.rating);
    };
    window.addEventListener("vector-rating",receive);
    return ()=>window.removeEventListener("vector-rating",receive);
  },[key]);
  async function vote(action:Vote){
    if(busy)return;
    setBusy(true);
    const previous=rating;
    const next=rating.userAction===action?null:action;
    setRating({
      userAction:next,
      likes:Math.max(0,rating.likes+Number(next==="like")-Number(rating.userAction==="like")),
      dislikes:Math.max(0,rating.dislikes+Number(next==="dislike")-Number(rating.userAction==="dislike")),
    });
    try{
      const path=`/api/web/rate/${encodeURIComponent(owner)}/${encodeURIComponent(moduleName)}/${action}?platform=${platform}`;
      const {summary}=await json<{summary:RatingState}>(path,{method:"POST"});
      setRating(summary);
      window.dispatchEvent(new CustomEvent("vector-rating",{detail:{key,rating:summary}}));
    }catch(err){
      haptic("error");
      setRating(previous);
      const message=err instanceof Error?err.message:"";
      if(message==="401")setLogin(true);
      else if(message==="429")toast.error(en?"Wait a few seconds before voting again":"Подожди пару секунд перед следующей оценкой");
      else toast.error(en?"Could not save your vote":"Не удалось сохранить оценку");
    }finally{setBusy(false)}
  }
  return <>
    <div className={"v-rating"+(small?" small":"")}>
      {(["like","dislike"] as const).map(action=>{
        const isLike=action==="like";
        const Icon=isLike?ThumbsUpIcon:ThumbsDownIcon;
        const label=isLike?(en?"Like":"Нравится"):(en?"Dislike":"Не нравится");
        return <button type="button" aria-label={label} aria-pressed={rating.userAction===action} title={label}
          key={action} data-vote={action} disabled={busy} onClick={()=>void vote(action)}>
            <Icon size={small?17:19} weight={rating.userAction===action?"fill":"regular"}/>
            <span>{isLike?rating.likes:rating.dislikes}</span>
        </button>
      })}
    </div>
    {login&&<AuthRequiredModal lang={lang} title={en?"Sign in":"Войти"} description={en?"Sign in to vote.":"Войди, чтобы оценить модуль."} onClose={()=>setLogin(false)}/>}
  </>
}
