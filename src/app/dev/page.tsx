import type { ComponentProps } from "react";
import { redirect } from "next/navigation";
import { backend } from "@/lib/backend";
import DevPageClient from "./DevPageClient";

export const dynamic = "force-dynamic";

type MeResponse = {
  github_verified: boolean;
  user: {
    id: string; telegram_id: string; username: string | null;
    first_name: string | null; last_name: string | null;
    photo_url: string | null; display_name: string;
  };
};

type ModulesResponse = { modules: NonNullable<ComponentProps<typeof DevPageClient>["initialModules"]> };
type FlagsResponse = {
  flags: NonNullable<ComponentProps<typeof DevPageClient>["initialFlags"]>;
  summary: NonNullable<ComponentProps<typeof DevPageClient>["initialSummary"]>;
};

export default async function Page() {
  const me = await backend<MeResponse>("/api/me");
  if (!me.github_verified) redirect("/");

  const [modulesData, flagsData, botData] = await Promise.all([
    backend<ModulesResponse>("/api/me/modules").catch(() => null),
    backend<FlagsResponse>("/api/me/abuse-flags?reviewed=false").catch(() => null),
    backend<{ username?: string }>("/api/tg-bot").catch(() => null),
  ]);

  return (
    <DevPageClient
      initialUser={me.user}
      initialModules={modulesData?.modules}
      initialLoadError={modulesData === null}
      initialFlags={flagsData?.flags}
      initialSummary={flagsData?.summary ?? null}
      initialFlagsError={!flagsData || !flagsData.summary}
      initialBotUsername={botData?.username ?? ""}
    />
  );
}
