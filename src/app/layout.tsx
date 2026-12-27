import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import "@fontsource-variable/manrope";
import { SiteTitle } from "@/components/SiteTitle";
import { SonnerToaster } from "@/components/SonnerToaster";
import { SceneProvider, RouteScene } from "@/components/Scenes";
import { TelegramBridge } from "@/components/MiniAppAuth";
import { readScene } from "@/lib/scenes";
import "@/components/modal-presence.css";
import "@/components/shell.css";
import "@/components/surfaces.css";

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#070b0e", colorScheme:"dark",
};

export async function generateMetadata(): Promise<Metadata> {
  const en = (await cookies()).get("vector_lang")?.value === "en";
  return {
    title: en ? "Vector · Userbot modules" : "Vector · Модули для юзерботов",
    description: en ? "Search Heroku and Hotaru modules, read code and build collections in Telegram."
      : "Ищи модули для Heroku и Hotaru, читай исходный код и собирай коллекции в Telegram.",
    icons: {icon:"/vector.svg",apple:"/apple-touch-icon.png"},
    manifest:"/manifest.json",
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar=await cookies();
  const scene=readScene(jar.get("vector_scene")?.value);
  return (
    <html lang={jar.get("vector_lang")?.value==="en"?"en":"ru"} data-scene={scene}
      data-theme={jar.get("vector_theme")?.value==="amoled"?"amoled":"dark"} suppressHydrationWarning>
      <body>
        <SceneProvider initial={scene}>
          <TelegramBridge/>
          <RouteScene/>
          {children}
          <Suspense fallback={null}><SiteTitle/></Suspense>
          <SonnerToaster/>
        </SceneProvider>
      </body>
    </html>
  );
}
