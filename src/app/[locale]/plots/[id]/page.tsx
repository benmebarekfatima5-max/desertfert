import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/FarmForms";
import { fmtDate, fmtNum, messagesFor, pageContext, statusLabel } from "@/lib/page";
import { getOwnedPlot, listPalmGroups, listPalms } from "@/services/farm.service";

export default async function PlotDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const [palms, groups] = await Promise.all([
    listPalms(user.id, id).catch(() => []),
    listPalmGroups(user.id, id).catch(() => []),
  ]);
  const cultivarLabel = plot.cultivar
    ? (locale === "ar" ? plot.cultivar.nameAr || plot.cultivar.nameEn : plot.cultivar.nameEn || plot.cultivar.nameAr) ||
      plot.cultivar.scientificName
    : "—";
  const methodLabel =
    dict.plots.methods[plot.irrigationMethod as keyof typeof dict.plots.methods] ?? plot.irrigationMethod;

  return (
    <main>
      <section className="card">
        <h1>{plot.name}</h1>
        <p className="muted">
          {dict.farms.name}:{" "}
          <Link href={`/${locale}/farms/${plot.farmId}`}>{plot.farm.name}</Link>
        </p>
        <p>{dict.plots.areaHa}: <bdi dir="ltr">{plot.areaHa ?? "—"}</bdi></p>
        <p>{dict.plots.palmCount}: <bdi dir="ltr">{plot.palmCount ?? "—"}</bdi></p>
        <p>{dict.common.cultivar}: {cultivarLabel}</p>
        <p>{dict.plots.soilTexture}: {plot.soilTextureClass ?? "—"}</p>
        <p>
          {dict.plots.irrigationMethod}: {methodLabel}
          {plot.irrigationFrequencyPerWeek !== null && plot.irrigationFrequencyPerWeek !== undefined
            ? ` · ${fmtNum(plot.irrigationFrequencyPerWeek, locale)}×/${dict.plots.irrigationFrequency.split("(")[1] ?? ""}`
            : ""}
        </p>
        <p>
          {dict.plots.plantingDensity}: <bdi dir="ltr">{plot.plantingDensityPerHa ?? "—"}</bdi>{" "}
          <span className="badge">
            {statusLabel(dict, plot.plantingDensityStatus)}
          </span>
        </p>
        {plot.notes ? <p>{plot.notes}</p> : null}
        <div className="actions">
          <Link className="btn" href={`/${locale}/plots/${id}/edit`}>{dict.common.edit}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/palms/new`}>{dict.plots.newPalm}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/palm-groups/new`}>{dict.plots.newGroup}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/soil-analyses`}>{dict.labs.soilTitle}</Link>
          <Link className="btn" href={`/${locale}/plots/${id}/water-analyses`}>{dict.labs.waterTitle}</Link>
        </div>
        <DeleteButton
          endpoint={`/api/v1/plots/${id}`}
          redirectTo={`/${locale}/farms/${plot.farmId}`}
          confirmLabel={dict.common.confirmDelete}
          deleteLabel={dict.common.delete}
          messages={messagesFor(dict, ["plots.hasPalms", "plots.hasRecords"])}
        />
      </section>

      <section className="card">
        <h2>{dict.plots.palms}</h2>
        {palms.length === 0 ? (
          <p>{dict.plots.noPalms}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.palms.label}</th>
                <th>{dict.common.cultivar}</th>
                <th>{dict.palmStatuses.ageYears}</th>
                <th>{dict.palmStatuses.productionStatus}</th>
                <th>{dict.palmStatuses.healthStatus}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {palms.map((p) => (
                <tr key={p.id}>
                  <td>{p.label}</td>
                  <td>
                    {p.cultivar
                      ? (locale === "ar" ? p.cultivar.nameAr || p.cultivar.nameEn : p.cultivar.nameEn || p.cultivar.nameAr) ||
                        p.cultivar.scientificName
                      : "—"}
                  </td>
                  <td>
                    <bdi dir="ltr">{p.ageYears ?? "—"}</bdi>{" "}
                    <span className="badge">
                      {statusLabel(dict, p.ageStatus)}
                    </span>
                  </td>
                  <td>{dict.palmStatuses.production[p.productionStatus as keyof typeof dict.palmStatuses.production] ?? p.productionStatus}</td>
                  <td>{dict.palmStatuses.health[p.healthStatus as keyof typeof dict.palmStatuses.health] ?? p.healthStatus}</td>
                  <td>
                    <Link href={`/${locale}/plots/${id}/palms/${p.id}/edit`}>{dict.common.edit}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>{dict.plots.palmGroups}</h2>
        {groups.length === 0 ? (
          <p>{dict.plots.noGroups}</p>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{dict.palmGroups.label}</th>
                <th>{dict.palmGroups.count}</th>
                <th>{dict.palmStatuses.ageYears}</th>
                <th>{dict.palmStatuses.plantingDate}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <td>{g.label}</td>
                  <td dir="ltr">{g.count ?? "—"}</td>
                  <td>
                    <bdi dir="ltr">{g.ageYears ?? "—"}</bdi>{" "}
                    <span className="badge">
                      {statusLabel(dict, g.ageStatus)}
                    </span>
                  </td>
                  <td>{fmtDate(g.plantingDate, locale)}</td>
                  <td>
                    <Link href={`/${locale}/plots/${id}/palm-groups/${g.id}/edit`}>{dict.common.edit}</Link>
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
