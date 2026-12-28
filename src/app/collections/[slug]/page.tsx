import type { ComponentProps } from "react";
import { notFound } from "next/navigation";
import { backend } from "@/lib/backend";
import { safeDecodeRouteParam } from "@/lib/route-params";
import { resolveLang } from "@/lib/lang";
import { CollectionDetailContent } from "./CollectionDetailContent";
import "./collection.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function CollectionDetailPage({ params }: PageProps) {
  const rawSlug = (await params).slug;
  const slug = safeDecodeRouteParam(rawSlug).trim();
  if (!slug || slug.length > 200) notFound();

  const [data, lang] = await Promise.all([
    backend<{ viewer:ComponentProps<typeof CollectionDetailContent>["viewer"];collection: ComponentProps<typeof CollectionDetailContent>["initialMeta"] & {modules:NonNullable<ComponentProps<typeof CollectionDetailContent>["initialModules"]>} }>(`/api/collections/${encodeURIComponent(rawSlug)}`),
    resolveLang(),
  ]);

  const {modules,...meta}=data.collection;
  const initialModules=modules?{modules,total:meta._count.modules,has_more:modules.length<meta._count.modules}:null;

  return (
    <main className="source-shell collection-shell">
      <CollectionDetailContent
        initialMeta={meta}
        viewer={data.viewer}
        initialLang={lang}
        initialModules={initialModules?.modules}
        initialTotal={initialModules?.total}
        initialHasMore={initialModules?.has_more}
      />
    </main>
  );
}
