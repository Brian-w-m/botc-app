import { notFound } from "next/navigation";
import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  BackLink,
  HeaderRow,
} from "@/components/layout/PageLayout";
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
    <PageShell>
      <PageHeader>
        <HeaderRow>
          <BackLink href="/">← Home</BackLink>
        </HeaderRow>
        <PageTitle>{name}</PageTitle>
      </PageHeader>
      <PageContent>
        <ScriptGuide {...guide} />
      </PageContent>
    </PageShell>
  );
}
