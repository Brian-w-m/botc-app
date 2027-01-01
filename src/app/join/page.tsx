import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  BackLink,
} from "@/components/layout/PageLayout";
import JoinRoomForm from "@/components/JoinRoomForm";
import flow from "@/components/layout/Flow.module.css";

export default function JoinPage() {
  return (
    <PageShell>
      <PageHeader>
        <BackLink href="/">← Home</BackLink>
        <PageTitle>Take your seat</PageTitle>
      </PageHeader>
      <PageContent narrow>
        <section className={flow.section}>
          <JoinRoomForm />
        </section>
      </PageContent>
    </PageShell>
  );
}
