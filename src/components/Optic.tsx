"use client";

import { memo, useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Lens = dynamic(()=>import("@samasante/liquid-glass").then(mod=>mod.Glass),{ssr:false});

// Keep the accessible controls in the DOM and refract only the underlying pixels.
export const Optic = memo(function Optic({radius=48, frost=7}: {radius?:number; frost?:number}) {
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    const reduced=window.matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)");
    function update(){setEnabled(!reduced.matches)}
    update();
    reduced.addEventListener("change",update);
    return ()=>reduced.removeEventListener("change",update);
  },[]);
  return enabled ? <div className="v-optic" aria-hidden="true">
    <Lens style={{width:"100%",height:"100%",borderRadius:radius,background:"transparent"}}
      optics={{frost,strength:.16,depth:.18,curvature:.18,dispersion:.3,bend:.55,bendWidth:.18,
        sheen:.32,glow:.04,specular:.57,saturate:1.35}}/>
  </div>:null;
});
