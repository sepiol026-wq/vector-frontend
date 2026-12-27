import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginPageContent } from "./LoginPageContent";
import { resolveLang } from "@/lib/lang";
import { safeReturnUrl } from "@/lib/return-url";
import { backend } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{lang?:string;return_url?:string}> }) {
  const params=await searchParams;
  if((await cookies()).has("vector_tg_session") && (await backend<{user:unknown}|null>("/api/me",null))?.user){
    const target=safeReturnUrl(params.return_url);
    redirect(target.startsWith("/login")?"/":target);
  }
  return <LoginPageContent initialLang={await resolveLang(params.lang)} standalone/>;
}
