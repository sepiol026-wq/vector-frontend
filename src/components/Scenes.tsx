"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LazyMotion, MotionConfig, domAnimation, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import * as m from "motion/react-m";
import { CheckIcon, MountainsIcon } from "@phosphor-icons/react";
import { scenes, sceneImage, type Scene } from "@/lib/scenes";
import { Optic } from "./Optic";

const names = {
  ru: { polar: "Сияние", luna: "Лунная ночь", dune: "Дюны" },
  en: { polar: "Aurora", luna: "Moonlight", dune: "Dunes" }
};

const SceneContext = createContext<{
  scene: Scene;
  pending: Scene | null;
  switchScene: (value: Scene) => void;
}>({ scene: "polar", pending: null, switchScene() {} });

export function SceneProvider({ children, initial }: { children: ReactNode; initial: Scene }) {
  const [scene, setScene] = useState(initial);
  const [pending, setPending] = useState<Scene | null>(null);
  const transition = useRef(0);
  const switchScene = useCallback(async (value: Scene) => {
    const id = ++transition.current;
    setPending(value);
    const image = new Image();
    image.src = document.querySelector(".atlas")?"/scenes/atlas"+(value==="polar"?"":"-"+value)+(window.innerWidth<=760?"-sm":"")+".webp":sceneImage(value, !document.querySelector(".welcome"), window.innerWidth <= 760);
    try { await image.decode(); } catch { /* the CSS background colour remains usable offline */ }
    if (transition.current !== id) return;
    document.documentElement.dataset.scene = value;
    document.cookie = "vector_scene=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setScene(value);
    setPending(null);
  }, []);
  return <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict>
    <SceneContext.Provider value={{scene, pending, switchScene}}>{children}</SceneContext.Provider>
  </LazyMotion></MotionConfig>;
}

export function Landscape({ welcome = false, atlas=false }: { welcome?: boolean;atlas?:boolean }) {
  const {scene} = useContext(SceneContext);
  const previous = useRef(scene);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const shiftX = useSpring(x, { stiffness: 65, damping: 22 });
  const shiftY = useSpring(y, { stiffness: 65, damping: 22 });
  const reduced = useReducedMotion();

  useEffect(() => {
    previous.current = scene;
    if (document.documentElement.dataset.motion==="off" || (!welcome&&!atlas) || reduced || !window.matchMedia("(hover: hover) and (pointer:fine)").matches) return;
    const move = (event: PointerEvent) => {
      x.set((.5 - event.clientX / window.innerWidth) * 18);
      y.set((.5 - event.clientY / window.innerHeight) * 12);
    };
    window.addEventListener("pointermove", move, {passive: true});
    return () => window.removeEventListener("pointermove", move);
  }, [welcome, atlas, reduced, x, y, scene]);

  const source = atlas?"/scenes/atlas"+(scene==="polar"?"":"-"+scene)+".webp":sceneImage(scene,!welcome);
  return <div className={welcome ? "landscape entry-art" : atlas?"landscape atlas":"landscape skyline"} aria-hidden="true">
    <m.div className="scenery" style={(welcome||atlas) && !reduced ? {x:shiftX, y:shiftY}:undefined}>
      <m.picture key={scene} initial={previous.current === scene || reduced ? false : {opacity:0.35,scale:1.04}}
        animate={{opacity:1,scale:1}} transition={{duration: .48, ease: [.22,1,.36,1]}}>
        <source media="(max-width:760px)" srcSet={atlas?source.replace(".webp","-sm.webp"):sceneImage(scene,!welcome,true)}/>
        <img alt="" src={source} fetchPriority="high" decoding="async" draggable={false}/>
      </m.picture>
    </m.div>
  </div>;
}

export function ScenePicker({lang, compact = false}: {lang:"ru"|"en"; compact?:boolean}) {
  const {scene,pending,switchScene} = useContext(SceneContext);
  return <div className={"scenes"+(compact?" scenes-compact":"")} role="group" aria-label={lang==="ru"?"Фон":"Scenery"}>
    <Optic/>
    {scenes.map(key => <m.button type="button" className="scene-thumb" key={key} aria-pressed={scene===key}
      title={names[lang][key]} aria-label={names[lang][key]} onClick={()=>switchScene(key)}
      whileTap={{scale:.94}} whileHover={{y:-2}} data-pending={pending===key}>
      <img alt="" width="90" height="48" src={"/scenes/"+key+"-thumb.webp"}/>
      {scene===key && <span><CheckIcon weight="bold" size={14}/></span>}
    </m.button>)}
  </div>
}

export function SceneCycle({lang}: {lang:"ru"|"en"}) {
  const {scene,switchScene} = useContext(SceneContext);
  const next = scenes[(scenes.indexOf(scene)+1) % scenes.length]!;
  const label = (lang==="ru"?"Сменить фон на «":"Switch scenery to “")+names[lang][next]+(lang==="ru"?"»":"”");
  return <button type="button" className="v-icon v-glass scene-cycle" title={label} aria-label={label}
    onClick={()=>switchScene(next)}><MountainsIcon size={22} weight="duotone"/></button>;
}

export function RouteScene() {
  const path = usePathname();
  return path.startsWith("/modules/") || path.startsWith("/developers/") || path.startsWith("/collections/") || path==="/dev"
    ? <Landscape/> : null;
}
