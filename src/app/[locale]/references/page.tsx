import Link from "next/link";
import { pageContext, badgeClass } from "@/lib/page";
import { listReferencesForUser } from "@/services/knowledge.service";
import { REFERENCE_STATUSES } from "@/lib/validation";

export default async function ReferencesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; sourceType?: string; verificationStatus?: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const items = await listReferencesForUser(user.role, {
    q: sp.q, sourceType: sp.sourceType, verificationStatus: sp.verificationStatus,
  }).catch(() => []);
  const K = dict.knowledge;

  return (
    <main>
      <section className="card">
        <h1>{K.referencesTitle}</h1>
        {!isAdmin ? <p className="muted">{K.adminOnlyNote}</p> : null}
        <form method="get" className="actions">
          <input name="q" defaultValue={sp.q ?? ""} placeholder={K.search} aria-label={K.search} />
          <select name="sourceType" defaultValue={sp.sourceType ?? ""} dir="ltr">
            <option value="">{K.all}</option>
            {Object.entries(K.sourceTypes).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {isAdmin ? (
            <select name="verificationStatus" defaultValue={sp.verificationStatus ?? ""} dir="ltr">
              <option value="">{K.all}</option>
              {REFERENCE_STATUSES.map((s) => (
                <option key={s} value={s}>{K.refStatuses[s as keyof typeof K.refStatuses] ?? s}</option>
              ))}
            </select>
          ) : null}
          <button className="btn" type="submit">{K.filter}</button>
          {isAdmin ? <Link className="btn" href={`/${locale}/references/new`}>{K.newReference}</Link> : null}
        </form>
        {items.length === 0 ? (
          <p>{K.emptyReferences}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{K.title}</th>
                <th>{K.authors}</th>
                <th>{K.year}</th>
                <th>{K.sourceType}</th>
                <th>{K.status}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/${locale}/references/${r.id}`}>{r.title || r.citationText.slice(0, 80)}</Link></td>
                  <td>{r.authors ?? "—"}</td>
                  <td dir="ltr">{r.year ?? "—"}</td>
                  <td>{K.sourceTypes[r.sourceType as keyof typeof K.sourceTypes] ?? r.sourceType}</td>
                  <td>
                    <span className={`badge ${badgeClass(r.verificationStatus)}`}>
                      {K.refStatuses[r.verificationStatus as keyof typeof K.refStatuses] ?? r.verificationStatus}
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
