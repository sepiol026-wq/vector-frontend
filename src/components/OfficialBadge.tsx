import {useId} from "react";

// A cut-glass rosette, recognisable down to the smallest author byline.
export function OfficialBadge({size=18,title="Подтверждённый автор"}:{size?:number;title?:string}){
  const id="seal"+useId().replace(/[^a-z0-9]/gi,"");
  return <svg className="verified-mark" role="img" aria-label={title} width={size} height={size} viewBox="0 0 24 24" fill="none">
    <title>{title}</title>
    <defs>
      <linearGradient id={id} x1="4" y1="1" x2="18" y2="23" gradientUnits="userSpaceOnUse">
        <stop stopColor="#b8f5ff"/><stop offset=".36" stopColor="#55c8ff"/>
        <stop offset=".64" stopColor="#339afa"/><stop offset="1" stopColor="#3761ee"/>
      </linearGradient>
    </defs>
    <path d="M10 1.65a3.35 3.35 0 0 1 4 0l1.56 1.14 1.96.07a3.42 3.42 0 0 1 3.28 2.98l.26 1.91 1.23 1.47a3.48 3.48 0 0 1 .35 4.05l-1 1.65.04 1.94a3.4 3.4 0 0 1-2.7 3.4l-1.89.42-1.41 1.3a3.39 3.39 0 0 1-3.68.59l-1.85-.73-1.94.16a3.4 3.4 0 0 1-3.5-2.27L4 17.91l-1.52-1.22a3.44 3.44 0 0 1-1.09-4.1l.73-1.79-.19-1.94a3.42 3.42 0 0 1 2.26-3.55l1.83-.65L7.18 3A3.38 3.38 0 0 1 10 1.65Z" fill={"url(#"+id+")"} stroke="#acf1ff" strokeOpacity=".47" strokeWidth=".75"/>
    <path fill="#fff" opacity=".17" d="M4.2 8q6-8 14-2l-6.7 4.1-7 3Z"/>
    <path d="m6.75 12.35 3.34 3.27L17.6 8.3" stroke="#fff" strokeWidth="2.85" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
