import Link from "next/link";
import { notFound } from "next/navigation";
import { AttachmentUpload } from "@/components/LabForms";
import { DeleteButton } from "@/components/FarmForms";
import { fmtDate, messagesFor, pageContext, statusLabel } from "@/lib/page";
import { t } from "@/lib/i18n";
import { getSoilAnalysis } from "@/services/lab.service";

type Row = [string, string];

export default async function SoilAnalysisDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; analysisId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, analysisId } = await params;
  const rec = await getSoilAnalysis(user.id, analysisId).catch(() => null);
  if (!rec || rec.plotId !== id) notFound();
  const L = dict.labs;

  const val = (v: number | null, unit?: string | null, status?: string) =>
    v === null
      ? `${statusLabel(dict, status ?? "MISSING")}`
      : `${v}${unit ? ` ${unit}` : ""} · ${statusLabel(dict, status ?? "MEASURED")}`;

  const rows: Row[] = [
    [L.sampledAt, fmtDate(rec.sampledAt, locale)],
    [L.labName, rec.labName ?? "—"],
    [L.reportRef, rec.reportRef ?? "—"],
    [`${L.ec} (${rec.ecMethod ?? "—"}${rec.extractionRatio ? ` ${rec.extractionRatio}` : ""})`, val(rec.ecValue, rec.ecUnit, rec.ecStatus)],
    [`${L.ecE} (${t(dict, `labs.ecESources.${rec.ecESource ?? "MEASURED"}`)})`, val(rec.ecE, rec.ecEUnit, rec.ecEStatus) + (rec.ecEDerivationNote ? ` — ${rec.ecEDerivationNote}` : "")],
    [L.ph, val(rec.ph, null, rec.phStatus)],
    [L.organicMatter, val(rec.organicMatterPct, rec.organicMatterUnit, rec.organicMatterStatus)],
    [`${L.textureClass}`, rec.textureClass ? `${rec.textureClass} · ${statusLabel(dict, rec.textureStatus)}` : statusLabel(dict, rec.textureStatus)],
    [`${L.availableN} (${rec.nitrogenMethod ?? "—"})`, val(rec.availableN, rec.availableNUnit, rec.availableNStatus)],
    [`${L.availableP} (${rec.phosphorusMethod ?? "—"})`, val(rec.availableP, rec.availablePUnit, rec.availablePStatus)],
    [`${L.availableK} (${rec.potassiumMethod ?? "—"})`, val(rec.availableK, rec.availableKUnit, rec.availableKStatus)],
    [L.calcium, val(rec.calcium, rec.calciumUnit, rec.calciumStatus)],
    [L.magnesium, val(rec.magnesium, rec.magnesiumUnit, rec.magnesiumStatus)],
    [L.sodium, val(rec.sodium, rec.sodiumUnit, rec.sodiumStatus)],
    [L.chloride, val(rec.chloride, rec.chlorideUnit, rec.chlorideStatus)],
    [`${L.sar} (${rec.sarSource ? t(dict, `labs.sarSources.${rec.sarSource}`) : t(dict, "labs.sarSources.NONE")}${rec.sarFormulaVersion ? ` · ${rec.sarFormulaVersion}` : ""})`,
      rec.sar === null ? L.sarNotComputed : val(rec.sar, null, rec.sarStatus)],
    [L.samplingDepth, val(rec.samplingDepthCm, "cm", rec.samplingDepthStatus)],
  ];

  return (
    <main>
      <section className="card">
        <h1>{L.soilTitle}</h1>
        {rec.supersededBy.length > 0 ? <p className="badge">{L.superseded}</p> : null}
        {rec.supersedesId ? <p className="muted">{L.supersedes} ✓</p> : null}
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
          <Link className="btn" href={`/${locale}/plots/${id}/soil-analyses/${analysisId}/correct`}>{L.correctSoil}</Link>
          <Link href={`/${locale}/plots/${id}/soil-analyses`}>{dict.common.back}</Link>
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
          endpoint={`/api/v1/soil-analyses/${analysisId}/attachments`}
          labels={{ attachFile: L.attachFile, upload: dict.common.create }}
          messages={messagesFor(dict, ["labs.fileRequired", "labs.fileEmpty", "labs.fileTooLarge", "labs.fileTypeInvalid"])}
        />
      </section>
    </main>
  );
}
