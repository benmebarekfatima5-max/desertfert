import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/FarmForms";
import { fmtDate, messagesFor, pageContext } from "@/lib/page";
import { getOwnedFarm, listPlots } from "@/services/farm.service";

export default async function FarmDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const farm = await getOwnedFarm(user.id, id).catch(() => null);
  if (!farm) notFound();
  const plots = await listPlots(user.id, id).catch(() => []);

  return (
    <main>
      <section className="card">
        <h1>{farm.name}</h1>
        {farm.description ? <p>{farm.description}</p> : null}
        <p>
          {[farm.location, farm.wilaya, farm.commune].filter(Boolean).join(" · ") || "—"}
        </p>
        {farm.geoLat !== null && farm.geoLong !== null ? (
          <p dir="ltr" style={{ textAlign: "start" }}>
            {farm.geoLat}, {farm.geoLong}
          </p>
        ) : null}
        <p>
          {dict.common.areaHa}: <bdi dir="ltr">{farm.sizeHa ?? "—"}</bdi>
        </p>
        <p className="muted">
          {dict.farms.created}: {fmtDate(farm.createdAt, locale)}
        </p>
        {farm.notes ? <p>{farm.notes}</p> : null}
        <div className="actions">
          <Link className="btn" href={`/${locale}/farms/${id}/edit`}>{dict.common.edit}</Link>
          <Link className="btn" href={`/${locale}/farms/${id}/plots/new`}>{dict.farms.newPlot}</Link>
          <Link href={`/${locale}/farms`}>{dict.common.back}</Link>
        </div>
        <DeleteButton
          endpoint={`/api/v1/farms/${id}`}
          redirectTo={`/${locale}/farms`}
          confirmLabel={dict.common.confirmDelete}
          deleteLabel={dict.common.delete}
          messages={messagesFor(dict, ["farms.hasPlots"])}
        />
      </section>

      <section className="card">
        <h2>{dict.farms.plots}</h2>
        {plots.length === 0 ? (
          <p>{dict.plots.empty}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.plots.name}</th>
                <th>{dict.plots.areaHa}</th>
                <th>{dict.plots.irrigationMethod}</th>
                <th>{dict.plots.palms}</th>
              </tr>
            </thead>
            <tbody>
              {plots.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/${locale}/plots/${p.id}`}>{p.name}</Link>
                  </td>
                  <td dir="ltr">{p.areaHa ?? "—"}</td>
                  <td>{dict.plots.methods[p.irrigationMethod as keyof typeof dict.plots.methods] ?? p.irrigationMethod}</td>
                  <td dir="ltr">{p._count.palms + p._count.palmGroups}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
