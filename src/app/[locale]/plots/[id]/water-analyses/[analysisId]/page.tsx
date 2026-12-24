import Link from "next/link";
import { notFound } from "next/navigation";
import { AttachmentUpload } from "@/components/LabForms";
import { DeleteButton } from "@/components/FarmForms";
import { fmtDate, messagesFor, pageContext, statusLabel } from "@/lib/page";
import { t } from "@/lib/i18n";
import { getWaterAnalysis } from "@/services/lab.service";

export default async function WaterAnalysisDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; analysisId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, analysisId } = await params;
  const rec = await getWaterAnalysis(user.id, analysisId).catch(() => null);
  if (!rec || rec.plotId !== id) notFound();
  const L = dict.labs;

  const val = (v: number | null, unit?: string | null, status?: string) =>
    v === null
      ? `${statusLabel(dict, status ?? "MISSING")}`
      : `${v}${unit ? ` ${unit}` : ""} · ${statusLabel(dict, status ?? "MEASURED")}`;

  const rows: [string, string][] = [
    [L.sampledAt, fmtDate(rec.sampledAt, locale)],
    [L.labName, rec.labName ?? "—"],
    [L.reportRef, rec.reportRef ?? "—"],
    [L.ecW, val(rec.ecW, "dS/m", rec.ecWStatus)],
    [L.ph, val(rec.ph, null, rec.phStatus)],
    [L.sodium, val(rec.sodium, rec.sodiumUnit, rec.sodiumStatus)],
    [L.calcium, val(rec.calcium, rec.calciumUnit, rec.calciumStatus)],
    [L.magnesium, val(rec.magnesium, rec.magnesiumUnit, rec.magnesiumStatus)],
    [L.chloride, val(rec.chloride, rec.chlorideUnit, rec.chlorideStatus)],
    [L.bicarbonate, val(rec.bicarbonate, rec.bicarbonateUnit, rec.bicarbonateStatus)],
    [L.sulfate, val(rec.sulfate, rec.sulfateUnit, rec.sulfateStatus)],
    [`${L.sar} (${rec.sarSource ? t(dict, `labs.sarSources.${rec.sarSource}`) : t(dict, "labs.sarSources.NONE")}${rec.sarFormulaVersion ? ` · ${rec.sarFormulaVersion}` : ""})`,
      rec.sar === null ? L.sarNotComputed : val(rec.sar, null, rec.sarStatus)],
  ];

  return (
    <main>
      <section className="card">
        <h1>{L.waterTitle}</h1>
        {rec.supersededBy.length > 0 ? <p className="badge">{L.superseded}</p> : null}
        <table className="data">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td><bdi dir="auto">{v}</bdi></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rec.notes ? <p>{rec.notes}</p> : null}
        <div className="actions">
          <Link className="btn" href={`/${locale}/plots/${id}/water-analyses/${analysisId}/correct`}>{L.correctWater}</Link>
          <Link href={`/${locale}/plots/${id}/water-analyses`}>{dict.common.back}</Link>
        </div>
      </section>

      <section className="card">
        <h2>{L.attachments}</h2>
        {rec.attachments.length === 0 ? (
          <p>{L.noAttachments}</p>
        ) : (
          <ul>
            {rec.attachments.map((a) => (
              <li key={a.id}>
                {a.fileName} ({Math.round(a.sizeBytes / 1024)} KB) —{" "}
                <a href={`/api/v1/attachments/${a.id}`}>{L.download}</a>{" "}
                <DeleteButton
                  endpoint={`/api/v1/attachments/${a.id}`}
                  confirmLabel={dict.common.confirmDelete}
                  deleteLabel={dict.common.delete}
                  messages={messagesFor(dict, [])}
                />
              </li>
            ))}
          </ul>
        )}
        <AttachmentUpload
          endpoint={`/api/v1/water-analyses/${analysisId}/attachments`}
          labels={{ attachFile: L.attachFile, upload: dict.common.create }}
          messages={messagesFor(dict, ["labs.fileRequired", "labs.fileEmpty", "labs.fileTooLarge", "labs.fileTypeInvalid"])}
        />
      </section>
    </main>
  );
}
