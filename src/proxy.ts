import { type NextRequest, NextResponse } from "next/server";

// Userbot loaders and browsers share the same /source link.
export function proxy(request: NextRequest) {
  const ua=request.headers.get("user-agent")??"";
  const accept=request.headers.get("accept")??"";
  if(request.headers.get("rsc")==="1"||(!/(?:curl|wget|httpie|VectorUserbotClient|python-requests|Python|aiohttp|Hotaru)\//i.test(ua)&&!/(?:text\/plain|application\/octet-stream)/i.test(accept)))return NextResponse.next();
  const path="/api"+request.nextUrl.pathname.replace(/\/$/,"")+"/raw";
  const origin=process.env.VECTOR_API_ORIGIN||"http://127.0.0.1:18100";
  const url=new URL(path+request.nextUrl.search,origin);
  return NextResponse.rewrite(url);
}
export const config={matcher:"/modules/:owner/:name/source"};
