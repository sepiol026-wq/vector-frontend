import { cookies } from "next/headers";
import { LoginPageContent } from "./login/LoginPageContent";
import { VectorHome } from "@/components/VectorHome";
import { backend } from "@/lib/backend";
import { parseFilters, feedPath, searchPath, asTab, type Card, type Developer, type Collection, type Profile, type CatalogPage } from "@/lib/catalog";
import { resolveLang } from "@/lib/lang";

export const dynamic = "force-dynamic";
export default async function Home({searchParams}: {searchParams: Promise<Record<string, string|string[]|undefined>>}) {
  const [values,jar]=await Promise.all([searchParams,cookies()]);
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries(values))if(typeof value==="string")params.set(key,value);
  const lang=await resolveLang(params.get("lang")??undefined);
  if(!jar.has("vector_tg_session"))return <LoginPageContent initialLang={lang} knownGuest/>;
  const filters=parseFilters(params);
  const tab=asTab(params.get("tab"));
  const seed=Math.floor(Date.now()/3600000).toString(36);
  // Deliver every primary tab with the initial server response, scoped to this session.
  const [profile,first,library,ranking]=await Promise.all([
    backend<Profile|null>("/api/me",null),
    (filters.q.trim()?backend<{results:Card[]}|null>(searchPath(filters.q.trim(),filters.scope),null)
      .then(data=>data?{modules:data.results,has_more:false,next_offset:data.results.length,total:data.results.length}:null)
      :backend<CatalogPage|null>(feedPath(filters,seed),null)).catch(()=>null),
    backend<{collections:Collection[]}|null>("/api/collections/user/me",null).catch(()=>null),
    backend<Developer[]|null>("/api/devstats",null).catch(()=>null),
  ]);
  if(!profile?.user)return <LoginPageContent initialLang={lang} knownGuest/>;
  return <VectorHome key={profile.user.id} initialLibrary={library?.collections??null} initialRanking={ranking} initialProfile={profile} initialLang={lang} first={first} initialTab={tab} seed={seed} filters={filters}/>;
}
