import Link from "next/link";
import { pageContext, badgeClass } from "@/lib/page";
import { listFertilizersForUser } from "@/services/knowledge.service";

export default async function FertilizersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; category?: string; verificationStatus?: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const items = await listFertilizersForUser(user.role, {
    q: sp.q, category: sp.category, verificationStatus: sp.verificationStatus,
  }).catch(() => []);
  const K = dict.knowledge;

  return (
    <main>
      <section className="card">
        <h1>{K.fertilizersTitle}</h1>
        {!isAdmin ? <p className="muted">{K.adminOnlyNote}</p> : null}
        <form method="get" className="actions">
          <input name="q" defaultValue={sp.q ?? ""} placeholder={K.search} aria-label={K.search} />
          <select name="category" defaultValue={sp.category ?? ""} dir="ltr">
            <option value="">{K.all}</option>
            {Object.entries(K.categories).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          {isAdmin ? (
            <select name="verificationStatus" defaultValue={sp.verificationStatus ?? ""} dir="ltr">
              <option value="">{K.all}</option>
              {Object.entries(K.fertStatuses).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          ) : null}
          <button className="btn" type="submit">{K.filter}</button>
          {isAdmin ? <Link className="btn" href={`/${locale}/fertilizers/new`}>{K.newFertilizer}</Link> : null}
        </form>
        {items.length === 0 ? (
          <p>{K.emptyFertilizers}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{K.commercialName}</th>
                <th>{K.manufacturer}</th>
                <th>{K.category}</th>
                <th>{K.physicalForm}</th>
                <th>{K.status}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr key={f.id}>
                  <td><Link href={`/${locale}/fertilizers/${f.id}`}>{f.commercialName}</Link></td>
                  <td>{f.manufacturer ?? "—"}</td>
                  <td>{K.categories[f.category as keyof typeof K.categories] ?? f.category}</td>
                  <td>{K.physicalForms[f.physicalForm as keyof typeof K.physicalForms] ?? f.physicalForm}</td>
                  <td>
                    <span className={`badge ${badgeClass(f.verificationStatus)}`}>
                      {K.fertStatuses[f.verificationStatus as keyof typeof K.fertStatuses] ?? f.verificationStatus}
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
