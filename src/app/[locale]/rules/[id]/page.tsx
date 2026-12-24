import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusAction } from "@/components/KnowledgeForms";
import { badgeClass, fmtDate, messagesFor, pageContext } from "@/lib/page";
import { getRuleForUser } from "@/services/knowledge.service";
import { RULE_STATUSES } from "@/lib/validation";

export default async function RuleDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const r = await getRuleForUser(user.role, id).catch(() => null);
  if (!r) notFound();
  const K = dict.knowledge;
  const isAdmin = user.role === "ADMIN";
  const msgs = messagesFor(dict, [
    "knowledge.ruleReferenceRequired", "knowledge.ruleReferenceUnverified", "knowledge.ruleNotApproved",
  ]);
  const threshold =
    r.operator === "BETWEEN"
      ? `${r.thresholdMin ?? "—"} – ${r.thresholdMax ?? "—"}`
      : `${r.operator} ${r.thresholdMin ?? r.thresholdMax ?? "—"}`;
  const rows: [string, string][] = [
    [K.code, r.code],
    [K.ruleVersion, String(r.ruleVersion)],
    [K.titleAr, r.titleAr ?? "—"],
    [K.titleEn, r.titleEn ?? "—"],
    [K.description, r.description ?? "—"],
    [K.nutrient, r.nutrient ?? "—"],
    [K.growthStage, r.growthStage ?? "—"],
    [`${K.parameter} · ${K.unitField}`, `${r.parameter} (${r.unit})`],
    [K.operator, `${threshold} ${r.unit}`],
    [K.actionType, r.actionType],
    [K.conditionsNote, r.conditionsNote ?? "—"],
    [K.limitationsNote, r.limitationsNote ?? "—"],
    [K.validFrom, fmtDate(r.validFrom, locale)],
    [K.validTo, fmtDate(r.validTo, locale)],
    [K.status, K.ruleStatuses[r.verificationStatus as keyof typeof K.ruleStatuses] ?? r.verificationStatus],
  ];

  return (
    <main>
      <section className="card">
        <h1 dir="ltr" style={{ textAlign: "start" }}>{r.code}</h1>
        <p>
          <span className={`badge ${badgeClass(r.verificationStatus)}`}>
            {K.ruleStatuses[r.verificationStatus as keyof typeof K.ruleStatuses] ?? r.verificationStatus}
          </span>
        </p>
        {r.verificationStatus === "PROVISIONAL" ? (
          <p className="alert-error">{K.provisionalHint}</p>
        ) : null}
        <table className="data">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}><th scope="row">{k}</th><td><bdi dir="auto">{v}</bdi></td></tr>
            ))}
          </tbody>
        </table>

        <h2>{K.references}</h2>
        {r.ruleRefs.length === 0 ? (
          <p>{K.ruleReferenceRequired}</p>
        ) : (
          <ul>
            {r.ruleRefs.map((link) => (
              <li key={link.id}>
                <Link href={`/${locale}/references/${link.referenceId}`}>
                  {link.reference.title || link.reference.citationText.slice(0, 80)}
                </Link>{" "}
                <span className="badge">
                  {K.refStatuses[link.reference.verificationStatus as keyof typeof K.refStatuses] ?? link.reference.verificationStatus}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="actions">
          <Link href={`/${locale}/rules`}>{dict.common.back}</Link>
          {isAdmin ? <Link className="btn" href={`/${locale}/rules/${id}/edit`}>{dict.common.edit}</Link> : null}
        </div>
        {isAdmin ? (
          <div className="actions">
            {RULE_STATUSES.filter((s) => s !== r.verificationStatus).map((s) => (
              <StatusAction key={s} endpoint={`/api/v1/rules/${id}/verify`}
                body={{ verificationStatus: s }}
                label={`${K.verify}: ${K.ruleStatuses[s as keyof typeof K.ruleStatuses] ?? s}`}
                messages={msgs} danger={s === "REJECTED"} />
            ))}
            <StatusAction endpoint={`/api/v1/rules/${id}/deactivate`}
              body={{ isActive: !r.isActive }} label={r.isActive ? K.deactivate : K.activate}
              messages={msgs} danger={r.isActive} />
          </div>
        ) : null}
      </section>
    </main>
  );
}
