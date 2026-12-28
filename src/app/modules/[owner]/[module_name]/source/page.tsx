import { ModuleSourceContent } from "./ModuleSourceContent";

export const runtime = "nodejs";

type PageProps = {
  params: Promise<{ owner: string; module_name: string }>;
  searchParams?: Promise<{ rev?: string; diff?: string; lang?: string }>;
};

export { generateMetadata } from "./metadata";

export default async function ModuleSourcePage(props: PageProps) {
  return (
    <main className="source-shell module-shell">
      <ModuleSourceContent params={props.params} searchParams={props.searchParams} />
    </main>
  );
}
