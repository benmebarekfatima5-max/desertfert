import { notFound } from "next/navigation";
import { WaterAnalysisForm } from "@/components/LabForms";
import { EC_UNITS, labInitial, labLabels, measurementStatusOptions, messagesFor, pageContext, SOIL_UNITS, WATER_UNITS } from "@/lib/page";
import { getWaterAnalysis } from "@/services/lab.service";

export default async function CorrectWaterAnalysisPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; analysisId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, analysisId } = await params;
  const rec = await getWaterAnalysis(user.id, analysisId).catch(() => null);
  if (!rec || rec.plotId !== id) notFound();

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.correctWater}</h1>
        <WaterAnalysisForm
          labels={labLabels(dict)}
          messages={messagesFor(dict, [
            "labs.statusMismatch", "labs.sarLabValueRequired", "labs.invalidDate",
          ])}
          initial={labInitial(rec)}
          endpoint={`/api/v1/water-analyses/${analysisId}/correct`}
          redirectTo={`/${locale}/plots/${id}/water-analyses`}
          submitLabel={dict.common.save}
          statusOptions={measurementStatusOptions(dict)}
          ecMethodOptions={[]}
          ecUnitOptions={EC_UNITS}
          soilUnitOptions={SOIL_UNITS}
          waterUnitOptions={WATER_UNITS}
        />
      </section>
    </main>
  );
}
