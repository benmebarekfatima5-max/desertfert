import { notFound } from "next/navigation";
import { fmtDate, pageContext } from "@/lib/page";
import { t } from "@/lib/i18n";
import { compareWaterAnalyses, getOwnedPlot, listWaterAnalyses } from "@/services/lab.service";

export default async function CompareWaterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const sp = await searchParams;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const analyses = await listWaterAnalyses(user.id, id).catch(() => []);
  const { analyses: pair, rows } = await compareWaterAnalyses(user.id, id, sp.a, sp.b).catch(() => ({
    analyses: [] as Awaited<ReturnType<typeof listWaterAnalyses>>,
    rows: [],
  }));
  const label = (aId: string) => {
    const a = analyses.find((x) => x.id === aId);
    return a ? fmtDate(a.sampledAt, locale) : aId;
  };

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.compare} — {dict.labs.waterTitle}</h1>
        <form method="get" className="actions">
          <label>
            {dict.labs.sampledAt} A{" "}
            <select name="a" defaultValue={sp.a ?? ""} dir="ltr">
              <option value="">—</option>
              {analyses.map((x) => (
                <option key={x.id} value={x.id}>{fmtDate(x.sampledAt, locale)}</option>
              ))}
            </select>
          </label>
          <label>
            {dict.labs.sampledAt} B{" "}
            <select name="b" defaultValue={sp.b ?? ""} dir="ltr">
              <option value="">—</option>
              {analyses.map((x) => (
                <option key={x.id} value={x.id}>{fmtDate(x.sampledAt, locale)}</option>
              ))}
            </select>
          </label>
          <button className="btn" type="submit">{dict.labs.compareAction}</button>
        </form>

        {pair.length < 2 ? (
          <p>{dict.labs.needTwo}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.labs.params.ecW}</th>
                <th>{label(pair[0]!.id)}</th>
                <th>{label(pair[1]!.id)}</th>
                <th>{dict.labs.delta}</th>
                <th>{dict.labs.comparable}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{t(dict, `labs.params.${r.key}`)}</td>
                  <td dir="ltr">{r.a.value ?? "—"}{r.a.unit ? ` ${r.a.unit}` : ""}</td>
                  <td dir="ltr">{r.b.value ?? "—"}{r.b.unit ? ` ${r.b.unit}` : ""}</td>
                  <td dir="ltr">
                    {r.comparable && r.delta !== null
                      ? `${r.delta >= 0 ? "+" : ""}${Number(r.delta.toPrecision(6))}${r.canonicalUnit ? ` ${r.canonicalUnit}` : ""}`
                      : "—"}
                  </td>
                  <td>
                    <span className={`badge ${r.comparable ? "badge-ok" : "badge-missing"}`}>
                      {r.comparable ? dict.labs.comparable : dict.labs.notComparable}
                    </span>{" "}
                    <span className="muted">{t(dict, `labs.reasons.${r.reason}`)}</span>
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
