import Link from "next/link";
import { pageContext } from "@/lib/page";

export default async function KnowledgeHubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  return (
    <main>
      <section className="card">
        <h1>{dict.knowledge.knowledge}</h1>
        {user.role !== "ADMIN" ? <p className="muted">{dict.knowledge.adminOnlyNote}</p> : null}
        <div className="actions">
          <Link className="btn" href={`/${locale}/fertilizers`}>{dict.knowledge.fertilizersTitle}</Link>
          <Link className="btn" href={`/${locale}/references`}>{dict.knowledge.referencesTitle}</Link>
          <Link className="btn" href={`/${locale}/rules`}>{dict.knowledge.rulesTitle}</Link>
        </div>
        <p>{dict.knowledge.unknownHint}</p>
      </section>
    </main>
  );
}
