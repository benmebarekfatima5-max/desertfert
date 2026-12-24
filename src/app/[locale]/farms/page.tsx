import Link from "next/link";
import { fmtDate, pageContext } from "@/lib/page";
import { listFarms } from "@/services/farm.service";

export default async function FarmsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const farms = await listFarms(user.id).catch(() => []);

  return (
    <main>
      <section className="card">
        <h1>{dict.farms.title}</h1>
        <div className="actions">
          <Link className="btn" href={`/${locale}/farms/new`}>{dict.farms.new}</Link>
        </div>
        {farms.length === 0 ? (
          <p>{dict.farms.empty}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.farms.name}</th>
                <th>{dict.farms.location}</th>
                <th>{dict.farms.wilaya}</th>
                <th>{dict.common.areaHa}</th>
                <th>{dict.farms.plots}</th>
                <th>{dict.farms.created}</th>
              </tr>
            </thead>
            <tbody>
              {farms.map((f) => (
                <tr key={f.id}>
                  <td>
                    <Link href={`/${locale}/farms/${f.id}`}>{f.name}</Link>
                  </td>
                  <td>{f.location ?? "—"}</td>
                  <td>{f.wilaya ?? "—"}</td>
                  <td dir="ltr">{f.sizeHa ?? "—"}</td>
                  <td dir="ltr">{f._count.plots}</td>
                  <td>{fmtDate(f.createdAt, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
