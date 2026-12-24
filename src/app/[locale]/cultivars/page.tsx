import Link from "next/link";
import { pageContext } from "@/lib/page";
import { listCultivars } from "@/services/farm.service";

export default async function CultivarsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const cultivars = await listCultivars().catch(() => []);
  const isAdmin = user.role === "ADMIN";

  return (
    <main>
      <section className="card">
        <h1>{dict.cultivars.title}</h1>
        {isAdmin ? (
          <div className="actions">
            <Link className="btn" href={`/${locale}/cultivars/new`}>{dict.cultivars.new}</Link>
          </div>
        ) : (
          <p className="muted">{dict.cultivars.adminOnly}</p>
        )}
        {cultivars.length === 0 ? (
          <p>{dict.cultivars.empty}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.cultivars.nameAr}</th>
                <th>{dict.cultivars.nameEn}</th>
                <th>{dict.cultivars.localNames}</th>
                <th>{dict.cultivars.verification}</th>
                {isAdmin ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {cultivars.map((c) => (
                <tr key={c.id}>
                  <td>{c.nameAr ?? "—"}</td>
                  <td>{c.nameEn ?? "—"}</td>
                  <td>{c.localNames ?? "—"}</td>
                  <td>
                    <span className="badge">
                      {dict.cultivars.statuses[c.verificationStatus as keyof typeof dict.cultivars.statuses] ?? c.verificationStatus}
                    </span>
                    {c.verificationStatus !== "VERIFIED" ? (
                      <span className="muted"> · {dict.cultivars.unverifiedHint}</span>
                    ) : null}
                  </td>
                  {isAdmin ? (
                    <td>
                      <Link href={`/${locale}/cultivars/${c.id}/edit`}>{dict.common.edit}</Link>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted">
          <i>{dict.cultivars.scientificName}: Phoenix dactylifera L.</i>
        </p>
      </section>
    </main>
  );
}
