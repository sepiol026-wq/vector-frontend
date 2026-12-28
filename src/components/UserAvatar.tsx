"use client";
import {useEffect,useState} from "react";

export type Identity={display_name:string;photo_url?:string|null;avatar_key?:string;telegram_id?:string};
const gradients=["#437bd6,#344c91","#2caa96,#235877","#ab6ad1,#584fab","#e5895f,#9e435b","#4196d2,#24446b","#5f9163,#295a53"];
const id=(u:Identity)=>u.avatar_key||u.photo_url?.match(/^\/api\/photo\/user\/(\d+)/)?.[1]||u.telegram_id;
export function authorAvatar(owner:string,name:string,profile?:Identity|null):Identity {
  return profile??{display_name:name.replace(/^@/,""),avatar_key:"gh:"+owner.toLowerCase(),photo_url:/^[a-z0-9-]+$/i.test(owner)?`/api/photo/github/${owner.toLowerCase()}`:null};
}
export function UserAvatar({user,className="",size,lazy=false}:{user:Identity;className?:string;size?:number;lazy?:boolean}){
  const [failed,setFailed]=useState<string|null>(null);
  const [fresh,setFresh]=useState<Identity>();
  const key=id(user);
  useEffect(()=>{
    function refresh(e:Event){
      const update=(e as CustomEvent).detail?.user;
      if(update&&key&&id(update)===key)setFresh(update);
    }
    window.addEventListener("vector-profile-updated",refresh);
    return ()=>window.removeEventListener("vector-profile-updated",refresh);
  },[key]);
  const active=fresh&&id(fresh)===key?fresh:user;
  const name=active.display_name.trim()||"?";
  const seed=Array.from(key||name).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0);
  const url=active.photo_url;
  const letter=Array.from(name.toUpperCase())[0];
  return <span className={"v-portrait "+className} role="img" aria-label={name}
    style={{display:"inline-grid",placeItems:"center",overflow:"hidden",flexShrink:0,width:size,height:size,borderRadius:"50%",background:`linear-gradient(145deg,${gradients[seed%gradients.length]})`,color:"#fff",fontWeight:720,fontSize:Math.round((size||44)*.42)}}>
    {url&&url!==failed?<img src={url} alt="" decoding="async" referrerPolicy="no-referrer" loading={lazy?"lazy":"eager"} onError={()=>setFailed(url)} style={{width:"100%",height:"100%",objectFit:"cover",minWidth:0,minHeight:0}}/>:letter}
  </span>;
}
