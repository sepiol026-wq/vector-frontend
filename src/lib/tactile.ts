export type Feedback="select"|"soft"|"light"|"medium"|"success"|"error"|"warning";
type Insets=Partial<Record<"top"|"bottom"|"left"|"right",number>>;
export type TelegramApp = {
  initData?:string;platform?:string;version?:string;isFullscreen?:boolean;
  ready:()=>void;expand?:()=>void;
  safeAreaInset?:Insets;contentSafeAreaInset?:Insets;viewportStableHeight?:number;viewportHeight?:number;
  isVersionAtLeast?:(version:string)=>boolean;
  requestFullscreen?:()=>void;exitFullscreen?:()=>void;hideKeyboard?:()=>void;
  setHeaderColor?:(color:string)=>void;setBackgroundColor?:(color:string)=>void;setBottomBarColor?:(color:string)=>void;
  onEvent?:(event:string,handler:()=>void)=>void;offEvent?:(event:string,handler:()=>void)=>void;
  downloadFile?:(options:{url:string;file_name:string},callback?:(accepted:boolean)=>void)=>void;
  openLink?:(url:string,options?:{try_instant_view?:boolean})=>void;
  openTelegramLink?:(url:string)=>void;
  showScanQrPopup?:(params:{text:string},callback:(text:string)=>boolean)=>void;
  closeScanQrPopup?:()=>void;
  openUrl?:(url:string)=>void;
  disableVerticalSwipes?:()=>void;enableVerticalSwipes?:()=>void;
  BackButton?:{show():void;hide():void;onClick(fn:()=>void):void;offClick(fn:()=>void):void};
  HapticFeedback?:{
    selectionChanged:()=>void;
    impactOccurred:(style:"soft"|"light"|"medium")=>void;
    notificationOccurred:(type:"success"|"warning"|"error")=>void;
  };
};
export function telegram(){
  if(typeof window==="undefined")return undefined;
  return (window as Window & {Telegram?:{WebApp?:TelegramApp}}).Telegram?.WebApp;
}
export function supported(app:TelegramApp,version:string){
  return app.isVersionAtLeast?.(version)??(!app.version||parseFloat(app.version)>=parseFloat(version));
}
export function option(key:"haptics"|"fullscreen"){
  try{return localStorage.getItem("vector_"+key)!=="off"}catch{return true}
}
export function setOption(key:"haptics"|"fullscreen",value:boolean){
  try{localStorage.setItem("vector_"+key,value?"on":"off")}catch{}
}
const pulse:Record<Feedback,number|number[]>={select:7,light:12,soft:9,medium:19,success:[12,43,16],error:[18,52,16,38,19],warning:[14,40,20]};
let last=-Infinity;

export function haptic(kind:Feedback="select"){
  if(typeof window==="undefined"||document.hidden||!option("haptics"))return;
  const now=performance.now();
  // One pulse per gesture, even when a nested control also changes a selection.
  if(now-last<55&&kind!=="error"&&kind!=="success")return;
  last=now;
  const app=telegram();
  if(app?.initData&&app.HapticFeedback&&supported(app,"6.1")){
    try{
      if(kind==="select")app.HapticFeedback.selectionChanged();
      else if(kind==="success"||kind==="error"||kind==="warning")app.HapticFeedback.notificationOccurred(kind);
      else app.HapticFeedback.impactOccurred(kind);
      return;
    }catch{/* Some embedded clients only implement part of the Telegram API. */}
  }
  if(navigator.maxTouchPoints>0&&typeof navigator.vibrate==="function"){
    try{navigator.vibrate(pulse[kind])}catch{}
  }
}

export function hideKeyboard(){
  const app=telegram();
  if(app?.initData&&supported(app,"9.1")){
    try{app.hideKeyboard?.()}catch{}
  }
}

export function requestFile(url:string, filename:string){
  const app=telegram();
  if(!app?.initData||!app.downloadFile||!supported(app,"8.0"))return false;
  try{
    const target=new URL(url,location.href);
    if(target.origin!==location.origin||target.protocol!=="https:"||!target.pathname.startsWith("/api/"))return false;
    app.downloadFile({url:target.href,file_name:filename.replace(/[^\p{L}\d._-]/gu,"_").slice(-112)});
    return true;
  }catch{return false}
}

export function openExternal(url: string) {
  const app = telegram();
  if (!app?.initData || !url) return false;
  let target: URL;
  try { target = new URL(url, location.href); } catch { return false; }
  if (target.protocol !== "https:" && target.protocol !== "http:") return false;
  const external = target.origin !== location.origin || target.pathname.startsWith("/api/auth/github");
  if (!external) return false;
  try {
    if ((target.hostname === "t.me" || target.hostname === "telegram.me") && app.openTelegramLink) {
      app.openTelegramLink(target.href);
      return true;
    }
    if (app.openLink) {
      app.openLink(target.href, { try_instant_view: false });
      return true;
    }
    if (app.openUrl) {
      app.openUrl(target.href);
      return true;
    }
    window.open(target.href, "_blank", "noopener,noreferrer");
    return true;
  } catch {
    return false;
  }
}
