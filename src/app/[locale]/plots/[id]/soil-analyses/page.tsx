import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDate, pageContext, statusLabel } from "@/lib/page";
import { getOwnedPlot, listSoilAnalyses } from "@/services/lab.service";

export default async function SoilHistoryPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const analyses = await listSoilAnalyses(user.id, id).catch(() => []);

  const trend = [...analyses]
    .filter((a) => a.supersededBy.length === 0 && a.ecE !== null)
    .sort((x, y) => x.sampledAt.getTime() - y.sampledAt.getTime());
  let svg: { points: string; min: number; max: number } | null = null;
  if (trend.length >= 2) {
    const vals = trend.map((t) => t.ecE as number);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = max - min || 1;
    const W = 560, H = 120, pad = 12;
    const points = vals
      .map((v, i) => {
        const x = pad + (i * (W - 2 * pad)) / (vals.length - 1);
        const y = H - pad - ((v - min) / range) * (H - 2 * pad);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
    svg = { points, min, max };
  }

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.soilTitle}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <div className="actions">
          <Link className="btn" href={`/${locale}/plots/${id}/soil-analyses/new`}>{dict.labs.newSoil}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/soil-analyses/compare`}>{dict.labs.compare}</Link>
          <Link href={`/${locale}/plots/${id}`}>{dict.common.back}</Link>
        </div>
        {analyses.length === 0 ? (
          <p>{dict.labs.soilEmpty}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.labs.sampledAt}</th>
                <th>{dict.labs.ecE}</th>
                <th>{dict.labs.ph}</th>
                <th>{dict.labs.labName}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {analyses.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDate(a.sampledAt, locale)}</td>
                  <td>
                    <bdi dir="ltr">{a.ecE ?? "—"}</bdi>{" "}
                    <span className={`badge ${a.ecE === null ? "badge-missing" : "badge-ok"}`}>
                      {statusLabel(dict, a.ecEStatus)}
                    </span>
                    {a.supersededBy.length > 0 ? <span className="badge">{dict.labs.superseded}</span> : null}
                  </td>
                  <td dir="ltr">{a.ph ?? "—"}</td>
                  <td>{a.labName ?? "—"}</td>
                  <td>
                    <Link href={`/${locale}/plots/${id}/soil-analyses/${a.id}`}>{dict.labs.history}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {svg ? (
          <>
            <h2>{dict.labs.trend}</h2>
            <svg viewBox="0 0 560 120" width="100%" height="120" role="img" aria-label={dict.labs.trend}>
              <polyline points={svg.points} fill="none" stroke="#2e6b34" strokeWidth="2" />
            </svg>
            <p className="muted" dir="ltr" style={{ textAlign: "start" }}>
              {svg.min} – {svg.max}
            </p>
          </>
        ) : null}
      </section>
    </main>
  );
}
