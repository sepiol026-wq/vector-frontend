import { cookies } from "next/headers";
import { LoginPageContent } from "./login/LoginPageContent";
import { VectorHome } from "@/components/VectorHome";
import { backend } from "@/lib/backend";
import { parseFilters, feedPath, asTab, type Profile, type CatalogPage } from "@/lib/catalog";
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
  // Start the first page with the profile. No browser waterfall after hydration.
  const [profile,first]=await Promise.all([
    backend<Profile|null>("/api/me",null),
    !filters.q && tab==="search"?backend<CatalogPage|null>(feedPath(filters,seed),null).catch(()=>null):null,
  ]);
  if(!profile?.user)return <LoginPageContent initialLang={lang} knownGuest/>;
  return <VectorHome initialProfile={profile} initialLang={lang} first={first} initialTab={tab} seed={seed} filters={filters}/>;
}
