import Link from "next/link";
import { notFound } from "next/navigation";
import ScriptGuide from "@/components/script/ScriptGuide";
import { getScriptGuideData } from "@/lib/games/script-guide-data";
import { scriptOptions } from "@/lib/games/script-options";

export function generateStaticParams() {
  return Object.keys(scriptOptions).map((scriptId) => ({ scriptId }));
}

export default async function PublicScriptPage({
  params,
}: {
  params: Promise<{ scriptId: string }>;
}) {
  const { scriptId } = await params;
  if (!Object.hasOwn(scriptOptions, scriptId)) notFound();
  const { name, ...guide } = getScriptGuideData(scriptId);

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="text-link">
              ← Home
            </Link>
          </div>
          <h1 className="page-title page-title--display">{name}</h1>
        </div>
      </header>
      <div className="app-container">
        <ScriptGuide {...guide} />
      </div>
    </main>
  );
}
