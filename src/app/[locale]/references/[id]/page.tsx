import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusAction } from "@/components/KnowledgeForms";
import { badgeClass, messagesFor, pageContext } from "@/lib/page";
import { getReferenceForUser } from "@/services/knowledge.service";
import { REFERENCE_STATUSES } from "@/lib/validation";

export default async function ReferenceDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const r = await getReferenceForUser(user.role, id).catch(() => null);
  if (!r) notFound();
  const K = dict.knowledge;
  const isAdmin = user.role === "ADMIN";
  const msgs = messagesFor(dict, []);
  const rows: [string, string][] = [
    [K.title, r.title ?? "—"],
    [K.citation, r.citationText],
    [K.authors, r.authors ?? "—"],
    [K.year, r.year !== null ? String(r.year) : "—"],
    [K.publisher, r.publisherOrJournal ?? "—"],
    [K.doiOrUrl, r.doiOrUrl ?? "—"],
    [K.sourceType, K.sourceTypes[r.sourceType as keyof typeof K.sourceTypes] ?? r.sourceType],
    [K.language, r.language ?? "—"],
    [K.cropRelevance, r.cropRelevance ?? "—"],
    [K.geoRelevance, r.geoRelevance ?? "—"],
    [K.topics, r.topics ?? "—"],
    [K.applicability, r.applicabilityNote ?? "—"],
    [K.limitations, r.limitationsNote ?? "—"],
    [K.status, K.refStatuses[r.verificationStatus as keyof typeof K.refStatuses] ?? r.verificationStatus],
  ];

  return (
    <main>
      <section className="card">
        <h1>{r.title || K.referencesTitle}</h1>
        <p>
          <span className={`badge ${badgeClass(r.verificationStatus)}`}>
            {K.refStatuses[r.verificationStatus as keyof typeof K.refStatuses] ?? r.verificationStatus}
          </span>
        </p>
        <table className="data">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}><th scope="row">{k}</th><td><bdi dir="auto">{v}</bdi></td></tr>
            ))}
          </tbody>
        </table>
        {r.notes ? <p>{r.notes}</p> : null}
        <div className="actions">
          <Link href={`/${locale}/references`}>{dict.common.back}</Link>
          {isAdmin ? <Link className="btn" href={`/${locale}/references/${id}/edit`}>{dict.common.edit}</Link> : null}
        </div>
        {isAdmin ? (
          <div className="actions">
            {REFERENCE_STATUSES.filter((s) => s !== r.verificationStatus).map((s) => (
              <StatusAction key={s} endpoint={`/api/v1/references/${id}/verify`}
                body={{ verificationStatus: s }}
                label={`${K.refStatuses[s as keyof typeof K.refStatuses] ?? s}`}
                messages={msgs} danger={s === "REJECTED"} />
            ))}
            <StatusAction endpoint={`/api/v1/references/${id}/deactivate`}
              body={{ isActive: !r.isActive }} label={r.isActive ? K.deactivate : K.activate}
              messages={msgs} danger={r.isActive} />
          </div>
        ) : null}
      </section>
    </main>
  );
}
