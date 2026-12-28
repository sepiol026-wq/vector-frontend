import {notFound} from "next/navigation";
import {backend} from "@/lib/backend";
import {revisionNumber} from "@/lib/diff";
import {resolveLang} from "@/lib/lang";
import type {ModuleView} from "@/lib/module-view";
import {safeDecodeRouteParam} from "@/lib/route-params";
import {NavBar} from "@/components/NavBar";
import {ModuleStage} from "@/components/ModuleStage";
import "@/components/module-detail.css";

type PageProps={
  params:Promise<{owner:string;module_name:string}>;
  searchParams?:Promise<{platform?:string;rev?:string;diff?:string;lang?:string}>
};

export async function ModuleSourceContent({params,searchParams}:PageProps){
  const [p,q]=await Promise.all([params,searchParams??Promise.resolve({} as Awaited<NonNullable<PageProps["searchParams"]>>)]);
  const path=[p.owner,p.module_name].map(v=>encodeURIComponent(safeDecodeRouteParam(v))).join("/");
  const platform=q.platform==="hotaru"?"hotaru":"heroku";
  const rev=revisionNumber(q.rev);
  const base=revisionNumber(q.diff);
  if(q.rev!==undefined&&!rev||q.diff!==undefined&&!base)notFound();
  const [data,lang]=await Promise.all([
    backend<ModuleView>(`/api/web/module-view/${path}?compact=1&platform=${platform}${rev?"&rev="+rev:""}`),
    resolveLang(q.lang)
  ]);
  if([rev,base].some(n=>n&&!data.revisions.some(r=>r.revision_no===n)))notFound();
  const en=lang==="en";
  return <>
    <NavBar user={data.user} backHref="/search" lang={lang} tabs={[
      {label:en?"Catalog":"Каталог",href:"/search"},
      {label:en?"Collections":"Коллекции",href:"/search?tab=collections"},
      {label:en?"Authors":"Авторы",href:"/search?tab=stats"}
    ]}/>
    <ModuleStage key={data.targetModule.id+":"+lang+":"+rev} data={data} lang={lang} rev={rev} base={base}/>
  </>;
}
