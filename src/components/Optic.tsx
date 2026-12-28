"use client";

import { memo, useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Lens = dynamic(()=>import("@samasante/liquid-glass").then(mod=>mod.Glass),{ssr:false});

// Keep the accessible controls in the DOM and refract only the underlying pixels.
export const Optic = memo(function Optic({radius=48,frost=7,thumb=false}:{radius?:number;frost?:number;thumb?:boolean}){
  const [resolution,setResolution]=useState(0);
  useEffect(()=>{
    const reduced=window.matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)");
    const mobile=matchMedia("(pointer:coarse), (max-width:860px)");
    function update(){
      const mode=document.documentElement.dataset.glass||"auto";
      // Map density follows the size of the refracting edge. Only geometry
      // changes invalidate it, never movement or scroll position.
      const size=thumb?96:mobile.matches?176:256;
      setResolution(reduced.matches||mode==="solid"||mode==="matte"?0:size);
    }
    mobile.addEventListener("change",update);
    update();
    reduced.addEventListener("change",update);
    window.addEventListener("vector-preferences",update);
    return ()=>{mobile.removeEventListener("change",update);reduced.removeEventListener("change",update);window.removeEventListener("vector-preferences",update)};
  },[thumb]);
  return resolution ? <div className="v-optic" aria-hidden="true">
    <Lens style={{width:"100%",height:"100%",borderRadius:radius,background:"transparent"}}
      optics={{mapSize:resolution,frost,strength:thumb?.27:.16,depth:thumb?.53:.18,curvature:thumb?.56:.18,
        dispersion:.30,bend:.55,bendWidth:.18,sheen:thumb?.4:.32,glow:.04,specular:.57,saturate:1.35}}/>
  </div>:null;
});
