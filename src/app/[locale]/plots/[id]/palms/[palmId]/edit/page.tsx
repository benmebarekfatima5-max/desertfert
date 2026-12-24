import { notFound } from "next/navigation";
import { DeleteButton, PalmForm } from "@/components/FarmForms";
import { measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { cultivarOptions } from "@/lib/page";
import { prisma } from "@/lib/db";
import { getOwnedPlot, listCultivars, listPalmGroups } from "@/services/farm.service";

export default async function EditPalmPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; palmId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, palmId } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const palm = await prisma.datePalm
    .findFirst({ where: { id: palmId, plotId: id } })
    .catch(() => null);
  if (!palm) notFound();
  const [cultivars, groups] = await Promise.all([
    listCultivars().catch(() => []),
    listPalmGroups(user.id, id).catch(() => []),
  ]);

  const labels = {
    label: dict.palms.label, cultivar: dict.common.cultivar, group: dict.palms.group,
    ageYears: dict.palmStatuses.ageYears, ageStatus: dict.palmStatuses.ageStatus,
    plantingDate: dict.palmStatuses.plantingDate, healthStatus: dict.palmStatuses.healthStatus,
    productionStatus: dict.palmStatuses.productionStatus, healthNotes: dict.palmStatuses.healthNotes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.palms.editTitle}</h1>
        <PalmForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid", "palms.invalidGroup"])}
          values={{
            label: palm.label, cultivarId: palm.cultivarId, groupId: palm.groupId,
            ageYears: palm.ageYears, ageStatus: palm.ageStatus,
            plantingDate: palm.plantingDate ? palm.plantingDate.toISOString().slice(0, 10) : null,
            healthStatus: palm.healthStatus, productionStatus: palm.productionStatus,
            healthNotes: palm.healthNotes,
          }}
          endpoint={`/api/v1/palms/${palmId}`}
          method="PATCH"
          redirectTo={`/${locale}/plots/${id}`}
          submitLabel={dict.common.save}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          groupOptions={groups.map((g) => ({ id: g.id, label: g.label }))}
          statusOptions={measurementStatusOptions(dict)}
          healthOptions={Object.entries(dict.palmStatuses.health).map(([value, label]) => ({ value, label }))}
          productionOptions={Object.entries(dict.palmStatuses.production).map(([value, label]) => ({ value, label }))}
          noneLabel={dict.common.none}
        />
        <div style={{ marginBlockStart: "1rem" }}>
          <DeleteButton
            endpoint={`/api/v1/palms/${palmId}`}
            redirectTo={`/${locale}/plots/${id}`}
            confirmLabel={dict.common.confirmDelete}
            deleteLabel={dict.common.delete}
            messages={messagesFor(dict, [])}
          />
        </div>
      </section>
    </main>
  );
}
