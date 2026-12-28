"use client";
import {memo,useLayoutEffect,useRef} from "react";
import {haptic} from "@/lib/tactile";
import {Optic} from "./Optic";
import "./liquid.css";

type Box={x:number;w:number;h:number;top:number};
type Press={id:number;x:number;y:number;current:number;held:boolean;left:number;from:number;boxes:Box[];pointer:HTMLElement;last:number;time:number;velocity:number};
const center=(r:Box)=>r.x+r.w/2;
const shape=(el:HTMLElement)=>({x:el.offsetLeft,w:el.offsetWidth,h:el.offsetHeight,top:el.offsetTop});
const matrix=(x:number,sx=1,sy=1)=>`translate3d(${x}px,0,0) scale(${sx},${sy})`;
const motionOff=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.motion==="off";

// Sample a damped spring up front. Only transforms change while the compositor
// animates the precomputed lens. Reverse direction from the current position.
function spring(dx:number,ratio:number,velocity:number){
  return Array.from({length:31},(_,i)=>{
    const t=i/30;
    const decay=Math.exp(-7.3*t);
    const rest=i===30?0:decay*(Math.cos(8*t)+.9125*Math.sin(8*t));
    const wave=Math.sin(t*Math.PI*2.35)*Math.exp(-4.3*t);
    const stretch=Math.min(.29,.11+Math.abs(dx)*.001)*wave*1.72;
    const drift=i===30?0:Math.min(14,Math.max(-14,velocity*6))*decay*Math.sin(8*t);
    return {transform:matrix(dx*rest+drift,1+(ratio-1)*rest+stretch,1-stretch*.44),offset:t};
  });
}
function reflect(rail:HTMLElement,layer:HTMLElement,items:HTMLElement[],boxes:Box[]){
  const frag=document.createDocumentFragment();
  items.forEach((item,i)=>{
    const b=boxes[i]!;
    if(!b.w)return;
    const style=getComputedStyle(item);
    const label=document.createElement("i");
    label.className="lens-label";
    Object.assign(label.style,{left:b.x+"px",width:b.w+"px",height:b.h+"px",top:b.top+"px",fontFamily:style.fontFamily,
      fontSize:style.fontSize,fontWeight:style.fontWeight,letterSpacing:style.letterSpacing,gap:style.gap,flexDirection:style.flexDirection});
    const icon=item.querySelector(":scope>svg");
    if(icon&&getComputedStyle(icon).display!=="none"){
      const copy=icon.cloneNode(true) as SVGElement;
      const shape=getComputedStyle(icon);
      copy.style.width=shape.width;copy.style.height=shape.height;
      label.appendChild(copy);
    }
    label.dataset.label=item.innerText.trim();
    frag.appendChild(label);
  });
  layer.style.width=rail.clientWidth+"px";layer.replaceChildren(frag);
}

export const Liquid=memo(function Liquid({index}:{index:number}){
  const outer=useRef<HTMLDivElement>(null),mirror=useRef<HTMLDivElement>(null);
  const position=useRef<Box|null>(null);
  const impulse=useRef(0);
  useLayoutEffect(()=>{
    const rail=outer.current?.parentElement,el=outer.current,copy=mirror.current;
    if(!el||!rail||!copy)return;
    const items=Array.from(rail.querySelectorAll<HTMLElement>(":scope > button,:scope > a"));
    const target=items[index];
    el.hidden=!target;
    let press:Press|null=null,frame=0,holdTimer=0,tween:Animation|undefined;
    function place(box:Box,animate:boolean){
      if(!el||!box.w)return;
      const prior=position.current;
      const dx=prior?center(prior)-center(box):0;
      const ratio=prior?prior.w/box.w:1;
      position.current=box;
      el.style.width=box.w+"px";el.style.height=box.h+"px";
      el.style.top=box.top+"px";el.style.left=box.x+"px";
      el.style.transform="none";
      if(animate&&prior&&(Math.abs(dx)>.35||Math.abs(ratio-1)>.01)&&!motionOff()){
        tween?.cancel();
        tween=el.animate(spring(dx,ratio,impulse.current),{duration:document.documentElement.dataset.motion==="fast"?185:430,easing:"linear"});
      }
      impulse.current=0;
    }
    function align(){
      if(press)return;
      if(!target||!target.offsetWidth){el!.hidden=true;position.current=null;return}
      el!.hidden=false;place(shape(target),true);
    }
    function drag(){
      frame=0;
      const p=press;if(!p?.held)return;
      const visible=p.boxes.filter(b=>b.w>0);
      if(!visible.length)return;
      const start=center(visible[0]!),end=center(visible.at(-1)!);
      const x=p.last-p.left;
      const cx=x<start?start-Math.min(13,(start-x)*.28):x>end?end+Math.min(13,(x-end)*.28):x;
      let pick=p.current,distance=Infinity;
      p.boxes.forEach((b,i)=>{const d=Math.abs(cx-center(b));if(b.w&&d<distance){distance=d;pick=i}});
      if(pick!==p.current){p.current=pick;haptic("select")}
      const b=p.boxes[p.from]!,dest=p.boxes[pick]!;
      const speed=motionOff()?0:Math.min(.13,Math.abs(p.velocity)*.062);
      const stretch=motionOff()?1:1.04+speed;
      const w=dest.w*stretch;
      const zoom=motionOff()?1:1.105;
      const sx=w/b.w,sy=motionOff()?1:1.105-speed*.42;
      el!.style.transform=matrix(cx-center(b),sx,sy);
      // Remove the normal-size text exactly beneath the moving capsule, so
      // the magnified copy never leaves a second set of glyphs under it.
      const radius=b.h*sy/2;
      for(let i=0;i<items.length;i++){
        const item=items[i]!,box=p.boxes[i]!;
        const l=cx-w*.5-box.x,r=cx+w*.5-box.x,mid=b.top+b.h/2-box.top;
        item.style.clipPath=r<=0||l>=box.w?"":`path(evenodd,"M-2 -2 H${box.w+2} V${box.h+2} H-2Z M${l+radius} ${mid-radius} H${r-radius} a${radius} ${radius} 0 0 1 0 ${2*radius} H${l+radius} a${radius} ${radius} 0 0 1 0 ${-2*radius}Z")`;
      }
      copy!.style.transform=matrix(b.w/2-cx*zoom/sx,zoom/sx,zoom/sy);
      position.current={...b,x:cx-w/2,w};
    }
    function lift(){
      const p=press;
      if(!p||p.held||!el||!rail||!copy)return;
      p.held=true;
      tween?.cancel();clearTimeout(holdTimer);
      const start=p.boxes[p.from]!;
      place(start,false);el.hidden=false;
      reflect(rail,copy,items,p.boxes);
      copy.style.top=-start.top+"px";copy.style.height=rail.clientHeight+"px";
      rail.dataset.dragLens="true";
      try{p.pointer.setPointerCapture(p.id)}catch{}
      haptic("light");drag();
    }
    function down(e:PointerEvent){
      if(!e.isPrimary||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!rail)return;
      delete rail.dataset.dropAt;
      const node=(e.target as Element).closest<HTMLElement>("button,a");
      const from=node?items.indexOf(node):-1;
      if(!node||from<0||node.matches(":disabled"))return;
      press={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,velocity:0,time:e.timeStamp,pointer:node,current:from,held:false,
        left:rail.getBoundingClientRect().left+rail.clientLeft,from,boxes:items.map(shape)};
      holdTimer=window.setTimeout(lift,145);
    }
    function move(e:PointerEvent){
      const p=press;
      if(!p||e.pointerId!==p.id)return;
      const dx=Math.abs(e.clientX-p.x),dy=Math.abs(e.clientY-p.y);
      if(!p.held&&dy>9&&dy>dx){stop();return}
      p.velocity=(e.clientX-p.last)/Math.max(e.timeStamp-p.time,8);
      p.last=e.clientX;p.time=e.timeStamp;
      if(dx>5&&!p.held)lift();
      if(p.held&&!frame)frame=requestAnimationFrame(drag);
    }
    function stop(e?:PointerEvent){
      const p=press;
      if(!p||e&&e.pointerId!==p.id)return;
      clearTimeout(holdTimer);cancelAnimationFrame(frame);frame=0;
      if(!p.held){press=null;return}
      if(e?.type==="pointerup"){p.last=e.clientX;drag()}
      press=null;
      delete rail!.dataset.dragLens;
      items.forEach(item=>item.style.removeProperty("clip-path"));
      copy!.replaceChildren();
      if(p.pointer.hasPointerCapture(p.id))p.pointer.releasePointerCapture(p.id);
      impulse.current=p.velocity;
      const choice=e?.type==="pointerup"?items[p.current]:null;
      if(choice){
        rail!.dataset.dropAt=String(performance.now());
        if(p.current!==index&&!choice.matches(":disabled")){choice.click();return}
      }
      align();
    }
    const prevent=(e:Event)=>{if(press||rail!.dataset.dragLens)e.preventDefault()};
    const click=(e:MouseEvent)=>{
      if(e.isTrusted&&e.detail>0&&performance.now()-Number(rail!.dataset.dropAt)<450){e.preventDefault();e.stopImmediatePropagation()}
    };
    align();
    const observer=new ResizeObserver(align);
    observer.observe(rail);if(target)observer.observe(target);
    rail.addEventListener("pointerdown",down);
    rail.addEventListener("pointermove",move,{passive:true});
    rail.addEventListener("pointerup",stop);rail.addEventListener("pointercancel",stop);
    rail.addEventListener("contextmenu",prevent);rail.addEventListener("dragstart",prevent);
    rail.addEventListener("click",click,true);
    return ()=>{
      if(tween?.playState==="running"&&position.current){
        const m=new DOMMatrixReadOnly(getComputedStyle(el).transform);
        const box=position.current;
        position.current={...box,x:box.x+m.m41+box.w*(1-m.a)/2,w:box.w*m.a};
      }
      clearTimeout(holdTimer);cancelAnimationFrame(frame);tween?.cancel();observer.disconnect();
      items.forEach(item=>item.style.removeProperty("clip-path"));
      delete rail.dataset.dragLens;
      rail.removeEventListener("pointerdown",down);rail.removeEventListener("pointermove",move);
      rail.removeEventListener("pointerup",stop);rail.removeEventListener("pointercancel",stop);
      rail.removeEventListener("contextmenu",prevent);rail.removeEventListener("dragstart",prevent);
      rail.removeEventListener("click",click,true);
    };
  },[index]);
  return <div ref={outer} className="liquid" aria-hidden="true">
    <Optic radius={32} frost={1.6} thumb/>
    <div className="lens-mirror" ref={mirror}/>
  </div>;
});
