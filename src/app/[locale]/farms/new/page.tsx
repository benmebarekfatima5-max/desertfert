import { FarmForm } from "@/components/FarmForms";
import { messagesFor, pageContext } from "@/lib/page";

export default async function NewFarmPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict } = await pageContext(params);
  const labels = {
    name: dict.farms.name, description: dict.farms.description,
    location: dict.farms.location, wilaya: dict.farms.wilaya, commune: dict.farms.commune,
    geoLat: dict.farms.geoLat, geoLong: dict.farms.geoLong,
    sizeHa: dict.common.areaHa, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.farms.new}</h1>
        <FarmForm
          labels={labels}
          messages={messagesFor(dict, [])}
          endpoint="/api/v1/farms"
          method="POST"
          redirectTo={`/${locale}/farms`}
          submitLabel={dict.common.create}
        />
      </section>
    </main>
  );
}
