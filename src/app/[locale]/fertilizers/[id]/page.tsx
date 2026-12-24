import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusAction } from "@/components/KnowledgeForms";
import { badgeClass, messagesFor, pageContext } from "@/lib/page";
import { getFertilizerForUser } from "@/services/knowledge.service";

export default async function FertilizerDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const f = await getFertilizerForUser(user.role, id).catch(() => null);
  if (!f) notFound();
  const K = dict.knowledge;
  const isAdmin = user.role === "ADMIN";
  const msgs = messagesFor(dict, ["knowledge.sourceRequired"]);
  const rows: [string, string][] = [
    [K.commercialName, f.commercialName],
    [K.manufacturer, f.manufacturer ?? "—"],
    [K.category, K.categories[f.category as keyof typeof K.categories] ?? f.category],
    [K.formulation, f.formulation ?? "—"],
    [K.physicalForm, K.physicalForms[f.physicalForm as keyof typeof K.physicalForms] ?? f.physicalForm],
    [K.percentageBasis, f.percentageBasis === "MASS_PCT" ? K.basisMassPct : f.percentageBasis === "MASS_VOLUME" ? K.basisMassVolume : K.basisUnknown],
    [`${K.nPct} / ${K.p2o5Pct} / ${K.k2oPct}`, `${f.nPct ?? "—"} / ${f.p2o5Pct ?? "—"} / ${f.k2oPct ?? "—"}`],
    [`${K.caPct} / ${K.mgPct} / ${K.sPct}`, `${f.caPct ?? "—"} / ${f.mgPct ?? "—"} / ${f.sPct ?? "—"}`],
    [`${K.nGPerL} / ${K.p2o5GPerL} / ${K.k2oGPerL}`, `${f.nGPerL ?? "—"} / ${f.p2o5GPerL ?? "—"} / ${f.k2oGPerL ?? "—"}`],
    [K.density, f.densityValue !== null ? `${f.densityValue} ${f.densityUnit ?? ""}` : "—"],
    [K.micronutrients, f.micronutrientsNote ?? "—"],
    [K.nutrientForms, f.nutrientForms ?? "—"],
    [K.compositionNote, f.compositionNote ?? "—"],
    [K.solubility, f.solubility ?? "—"],
    [K.applicationMethodForm, f.applicationMethod ?? "—"],
    [K.sourceDocument, f.sourceDocument ?? "—"],
    [K.status, K.fertStatuses[f.verificationStatus as keyof typeof K.fertStatuses] ?? f.verificationStatus],
  ];

  return (
    <main>
      <section className="card">
        <h1>{f.commercialName}</h1>
        <p>
          <span className={`badge ${badgeClass(f.verificationStatus)}`}>
            {K.fertStatuses[f.verificationStatus as keyof typeof K.fertStatuses] ?? f.verificationStatus}
          </span>
        </p>
        <p className="muted">{K.unknownHint}</p>
        <table className="data">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}><th scope="row">{k}</th><td><bdi dir="auto">{v}</bdi></td></tr>
            ))}
          </tbody>
        </table>
        {f.notes ? <p>{f.notes}</p> : null}
        <div className="actions">
          <Link href={`/${locale}/fertilizers`}>{dict.common.back}</Link>
          {isAdmin ? <Link className="btn" href={`/${locale}/fertilizers/${id}/edit`}>{dict.common.edit}</Link> : null}
        </div>
        {isAdmin ? (
          <div className="actions">
            {f.verificationStatus !== "VERIFIED" ? (
              <StatusAction endpoint={`/api/v1/fertilizers/${id}/verify`}
                body={{ verificationStatus: "VERIFIED" }} label={K.verify} messages={msgs} />
            ) : null}
            {f.verificationStatus !== "REJECTED" ? (
              <StatusAction endpoint={`/api/v1/fertilizers/${id}/verify`}
                body={{ verificationStatus: "REJECTED" }} label={K.reject} messages={msgs} danger
                confirmLabel={dict.common.confirmDelete} />
            ) : null}
            <StatusAction endpoint={`/api/v1/fertilizers/${id}/deactivate`}
              body={{ isActive: !f.isActive }} label={f.isActive ? K.deactivate : K.activate}
              messages={msgs} danger={f.isActive} confirmLabel={f.isActive ? dict.common.confirmDelete : undefined} />
          </div>
        ) : null}
      </section>
    </main>
  );
}
