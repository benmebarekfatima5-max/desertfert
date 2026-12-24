import Link from "next/link";
import { pageContext, badgeClass } from "@/lib/page";
import { listRulesForUser } from "@/services/knowledge.service";
import { RULE_STATUSES } from "@/lib/validation";

export default async function RulesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; verificationStatus?: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const items = await listRulesForUser(user.role, {
    q: sp.q, verificationStatus: sp.verificationStatus,
  }).catch(() => []);
  const K = dict.knowledge;

  return (
    <main>
      <section className="card">
        <h1>{K.rulesTitle}</h1>
        {!isAdmin ? <p className="muted">{K.adminOnlyNote} {K.provisionalHint}</p> : null}
        <form method="get" className="actions">
          <input name="q" defaultValue={sp.q ?? ""} placeholder={K.search} aria-label={K.search} />
          {isAdmin ? (
            <select name="verificationStatus" defaultValue={sp.verificationStatus ?? ""} dir="ltr">
              <option value="">{K.all}</option>
              {RULE_STATUSES.map((s) => (
                <option key={s} value={s}>{K.ruleStatuses[s as keyof typeof K.ruleStatuses] ?? s}</option>
              ))}
            </select>
          ) : null}
          <button className="btn" type="submit">{K.filter}</button>
          {isAdmin ? <Link className="btn" href={`/${locale}/rules/new`}>{K.newRule}</Link> : null}
        </form>
        {items.length === 0 ? (
          <p>{K.emptyRules}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{K.code}</th>
                <th>{locale === "ar" ? K.titleAr : K.titleEn}</th>
                <th>{K.parameter}</th>
                <th>{K.status}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/${locale}/rules/${r.id}`}>{r.code}</Link></td>
                  <td>{(locale === "ar" ? r.titleAr || r.titleEn : r.titleEn || r.titleAr) ?? "—"}</td>
                  <td dir="ltr">{r.parameter} {r.operator} {r.thresholdMin ?? ""}{r.thresholdMax !== null ? `–${r.thresholdMax}` : ""} {r.unit}</td>
                  <td>
                    <span className={`badge ${badgeClass(r.verificationStatus)}`}>
                      {K.ruleStatuses[r.verificationStatus as keyof typeof K.ruleStatuses] ?? r.verificationStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
