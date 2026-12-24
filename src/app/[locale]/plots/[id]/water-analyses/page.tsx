import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDate, pageContext, statusLabel } from "@/lib/page";
import { getOwnedPlot, listWaterAnalyses } from "@/services/lab.service";

export default async function WaterHistoryPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const analyses = await listWaterAnalyses(user.id, id).catch(() => []);

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.waterTitle}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <div className="actions">
          <Link className="btn" href={`/${locale}/plots/${id}/water-analyses/new`}>{dict.labs.newWater}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/water-analyses/compare`}>{dict.labs.compare}</Link>
          <Link href={`/${locale}/plots/${id}`}>{dict.common.back}</Link>
        </div>
        {analyses.length === 0 ? (
          <p>{dict.labs.waterEmpty}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.labs.sampledAt}</th>
                <th>{dict.labs.ecW}</th>
                <th>{dict.labs.ph}</th>
                <th>{dict.labs.sar}</th>
                <th>{dict.labs.labName}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {analyses.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDate(a.sampledAt, locale)}</td>
                  <td>
                    <bdi dir="ltr">{a.ecW ?? "—"}</bdi>{" "}
                    <span className={`badge ${a.ecW === null ? "badge-missing" : "badge-ok"}`}>
                      {statusLabel(dict, a.ecWStatus)}
                    </span>
                    {a.supersededBy.length > 0 ? <span className="badge">{dict.labs.superseded}</span> : null}
                  </td>
                  <td dir="ltr">{a.ph ?? "—"}</td>
                  <td dir="ltr">{a.sar ?? "—"}</td>
                  <td>{a.labName ?? "—"}</td>
                  <td>
                    <Link href={`/${locale}/plots/${id}/water-analyses/${a.id}`}>{dict.labs.history}</Link>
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
