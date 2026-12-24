"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

type Messages = Record<string, string>;

async function callApi(
  url: string,
  method: string,
  body?: unknown,
): Promise<{ ok: boolean; messageKey?: string }> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    | { error?: { messageKey?: string } }
    | null;
  return { ok: res.ok, messageKey: data?.error?.messageKey };
}

function num(form: FormData, name: string): number | null {
  const v = String(form.get(name) ?? "").trim();
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function str(form: FormData, name: string): string | undefined {
  const v = String(form.get(name) ?? "").trim();
  return v === "" ? undefined : v;
}
function sel(form: FormData, name: string): string | null {
  const v = String(form.get(name) ?? "").trim();
  return v === "" ? null : v;
}

function FormShell({
  children,
  error,
  busy,
  submitLabel,
  messages,
  onSubmit,
}: {
  children: React.ReactNode;
  error: string | null;
  busy: boolean;
  submitLabel: string;
  messages: Messages;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} noValidate>
      {error ? (
        <div className="alert-error" role="alert">
          {messages[error] ?? messages["errors.generic"] ?? error}
        </div>
      ) : null}
      {children}
      <button className="btn" type="submit" disabled={busy}>
        {busy ? (messages["common.loading"] ?? submitLabel) : submitLabel}
      </button>
    </form>
  );
}

export type CultivarOption = { id: string; label: string };
export type SelectOption = { value: string; label: string };

function CultivarSelect({
  label,
  options,
  defaultValue,
  noneLabel,
}: {
  label: string;
  options: CultivarOption[];
  defaultValue?: string | null;
  noneLabel: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name="cultivarId" defaultValue={defaultValue ?? ""}>
        <option value="">{noneLabel}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

// ---------------- Farms ----------------
export type FarmValues = {
  name: string; description?: string | null; location?: string | null;
  wilaya?: string | null; commune?: string | null; geoLat?: number | null;
  geoLong?: number | null; sizeHa?: number | null; notes?: string | null;
};
export function FarmForm({
  labels, messages, values, endpoint, method, redirectTo, submitLabel,
}: {
  labels: Record<string, string>;
  messages: Messages;
  values?: FarmValues;
  endpoint: string;
  method: "POST" | "PATCH";
  redirectTo: string;
  submitLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormShell
      error={error} busy={busy} submitLabel={submitLabel} messages={messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callApi(endpoint, method, {
            name: String(f.get("name") ?? ""), description: str(f, "description"),
            location: str(f, "location"), wilaya: str(f, "wilaya"),
            commune: str(f, "commune"), geoLat: num(f, "geoLat"),
            geoLong: num(f, "geoLong"), sizeHa: num(f, "sizeHa"), notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{labels.name}</span><input name="name" required defaultValue={values?.name ?? ""} /></label>
      <label className="field"><span>{labels.description}</span><textarea name="description" rows={3} defaultValue={values?.description ?? ""} /></label>
      <label className="field"><span>{labels.location}</span><input name="location" defaultValue={values?.location ?? ""} /></label>
      <label className="field"><span>{labels.wilaya}</span><input name="wilaya" defaultValue={values?.wilaya ?? ""} /></label>
      <label className="field"><span>{labels.commune}</span><input name="commune" defaultValue={values?.commune ?? ""} /></label>
      <label className="field"><span>{labels.geoLat}</span><input name="geoLat" type="number" step="any" dir="ltr" defaultValue={values?.geoLat ?? ""} /></label>
      <label className="field"><span>{labels.geoLong}</span><input name="geoLong" type="number" step="any" dir="ltr" defaultValue={values?.geoLong ?? ""} /></label>
      <label className="field"><span>{labels.sizeHa}</span><input name="sizeHa" type="number" step="any" min="0" dir="ltr" defaultValue={values?.sizeHa ?? ""} /></label>
      <label className="field"><span>{labels.notes}</span><textarea name="notes" rows={3} defaultValue={values?.notes ?? ""} /></label>
    </FormShell>
  );
}

// ---------------- Plots ----------------
export type PlotValues = {
  name: string; cultivarId?: string | null; areaHa?: number | null;
  palmCount?: number | null;
  soilTextureClass?: string | null; irrigationMethod?: string;
  irrigationFrequencyPerWeek?: number | null; plantingDensityPerHa?: number | null;
  plantingDensityStatus?: string; notes?: string | null;
};
export function PlotForm({
  labels, messages, values, endpoint, method, redirectTo, submitLabel,
  cultivarOptions, methodOptions, statusOptions, noneLabel,
}: {
  labels: Record<string, string>;
  messages: Messages;
  values?: PlotValues;
  endpoint: string; method: "POST" | "PATCH"; redirectTo: string; submitLabel: string;
  cultivarOptions: CultivarOption[]; methodOptions: SelectOption[];
  statusOptions: SelectOption[]; noneLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormShell
      error={error} busy={busy} submitLabel={submitLabel} messages={messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callApi(endpoint, method, {
            name: String(f.get("name") ?? ""), cultivarId: sel(f, "cultivarId"),
            areaHa: num(f, "areaHa"), palmCount: num(f, "palmCount"),
            soilTextureClass: str(f, "soilTextureClass"),
            irrigationMethod: String(f.get("irrigationMethod") ?? "UNKNOWN"),
            irrigationFrequencyPerWeek: num(f, "irrigationFrequencyPerWeek"),
            plantingDensityPerHa: num(f, "plantingDensityPerHa"),
            plantingDensityStatus: String(f.get("plantingDensityStatus") ?? "MISSING"),
            notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{labels.name}</span><input name="name" required defaultValue={values?.name ?? ""} /></label>
      <CultivarSelect label={labels.cultivar} options={cultivarOptions} defaultValue={values?.cultivarId} noneLabel={noneLabel} />
      <label className="field"><span>{labels.areaHa}</span><input name="areaHa" type="number" step="any" min="0" dir="ltr" defaultValue={values?.areaHa ?? ""} /></label>
      <label className="field"><span>{labels.palmCount}</span><input name="palmCount" type="number" step="1" min="0" dir="ltr" defaultValue={values?.palmCount ?? ""} /></label>
      <label className="field"><span>{labels.soilTexture}</span><input name="soilTextureClass" defaultValue={values?.soilTextureClass ?? ""} /></label>
      <label className="field">
        <span>{labels.irrigationMethod}</span>
        <select name="irrigationMethod" defaultValue={values?.irrigationMethod ?? "UNKNOWN"}>
          {methodOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.irrigationFrequency}</span><input name="irrigationFrequencyPerWeek" type="number" step="any" min="0" dir="ltr" defaultValue={values?.irrigationFrequencyPerWeek ?? ""} /></label>
      <label className="field"><span>{labels.plantingDensity}</span><input name="plantingDensityPerHa" type="number" step="any" min="0" dir="ltr" defaultValue={values?.plantingDensityPerHa ?? ""} /></label>
      <label className="field">
        <span>{labels.densityStatus}</span>
        <select name="plantingDensityStatus" defaultValue={values?.plantingDensityStatus ?? "MISSING"}>
          {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.notes}</span><textarea name="notes" rows={3} defaultValue={values?.notes ?? ""} /></label>
    </FormShell>
  );
}

// ---------------- Palms ----------------
export type PalmValues = {
  label: string; cultivarId?: string | null; groupId?: string | null;
  ageYears?: number | null; ageStatus?: string; plantingDate?: string | null;
  healthStatus?: string; productionStatus?: string; healthNotes?: string | null;
};
export function PalmForm({
  labels, messages, values, endpoint, method, redirectTo, submitLabel,
  cultivarOptions, groupOptions, statusOptions, healthOptions, productionOptions, noneLabel,
}: {
  labels: Record<string, string>;
  messages: Messages;
  values?: PalmValues;
  endpoint: string; method: "POST" | "PATCH"; redirectTo: string; submitLabel: string;
  cultivarOptions: CultivarOption[]; groupOptions: CultivarOption[];
  statusOptions: SelectOption[]; healthOptions: SelectOption[];
  productionOptions: SelectOption[]; noneLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormShell
      error={error} busy={busy} submitLabel={submitLabel} messages={messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callApi(endpoint, method, {
            label: String(f.get("label") ?? ""), cultivarId: sel(f, "cultivarId"),
            groupId: sel(f, "groupId"), ageYears: num(f, "ageYears"),
            ageStatus: String(f.get("ageStatus") ?? "MISSING"),
            plantingDate: str(f, "plantingDate"), healthStatus: String(f.get("healthStatus") ?? "UNKNOWN"),
            productionStatus: String(f.get("productionStatus") ?? "UNKNOWN"),
            healthNotes: str(f, "healthNotes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{labels.label}</span><input name="label" required defaultValue={values?.label ?? ""} /></label>
      <CultivarSelect label={labels.cultivar} options={cultivarOptions} defaultValue={values?.cultivarId} noneLabel={noneLabel} />
      <label className="field">
        <span>{labels.group}</span>
        <select name="groupId" defaultValue={values?.groupId ?? ""}>
          <option value="">{noneLabel}</option>
          {groupOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.ageYears}</span><input name="ageYears" type="number" step="any" min="0" dir="ltr" defaultValue={values?.ageYears ?? ""} /></label>
      <label className="field">
        <span>{labels.ageStatus}</span>
        <select name="ageStatus" defaultValue={values?.ageStatus ?? "MISSING"}>
          {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.plantingDate}</span><input name="plantingDate" type="date" dir="ltr" defaultValue={values?.plantingDate ?? ""} /></label>
      <label className="field">
        <span>{labels.healthStatus}</span>
        <select name="healthStatus" defaultValue={values?.healthStatus ?? "UNKNOWN"}>
          {healthOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{labels.productionStatus}</span>
        <select name="productionStatus" defaultValue={values?.productionStatus ?? "UNKNOWN"}>
          {productionOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.healthNotes}</span><textarea name="healthNotes" rows={3} defaultValue={values?.healthNotes ?? ""} /></label>
    </FormShell>
  );
}

// ---------------- Palm groups ----------------
export type GroupValues = {
  label: string; cultivarId?: string | null; count?: number | null;
  ageYears?: number | null; ageStatus?: string; plantingDate?: string | null; notes?: string | null;
};
export function PalmGroupForm({
  labels, messages, values, endpoint, method, redirectTo, submitLabel,
  cultivarOptions, statusOptions, noneLabel,
}: {
  labels: Record<string, string>;
  messages: Messages;
  values?: GroupValues;
  endpoint: string; method: "POST" | "PATCH"; redirectTo: string; submitLabel: string;
  cultivarOptions: CultivarOption[]; statusOptions: SelectOption[]; noneLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormShell
      error={error} busy={busy} submitLabel={submitLabel} messages={messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const count = num(f, "count");
          const r = await callApi(endpoint, method, {
            label: String(f.get("label") ?? ""), cultivarId: sel(f, "cultivarId"),
            count, ageYears: num(f, "ageYears"),
            ageStatus: String(f.get("ageStatus") ?? "MISSING"),
            plantingDate: str(f, "plantingDate"), notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{labels.label}</span><input name="label" required defaultValue={values?.label ?? ""} /></label>
      <CultivarSelect label={labels.cultivar} options={cultivarOptions} defaultValue={values?.cultivarId} noneLabel={noneLabel} />
      <label className="field"><span>{labels.count}</span><input name="count" type="number" step="1" min="1" dir="ltr" defaultValue={values?.count ?? ""} /></label>
      <label className="field"><span>{labels.ageYears}</span><input name="ageYears" type="number" step="any" min="0" dir="ltr" defaultValue={values?.ageYears ?? ""} /></label>
      <label className="field">
        <span>{labels.ageStatus}</span>
        <select name="ageStatus" defaultValue={values?.ageStatus ?? "MISSING"}>
          {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{labels.plantingDate}</span><input name="plantingDate" type="date" dir="ltr" defaultValue={values?.plantingDate ?? ""} /></label>
      <label className="field"><span>{labels.notes}</span><textarea name="notes" rows={3} defaultValue={values?.notes ?? ""} /></label>
    </FormShell>
  );
}

// ---------------- Cultivars ----------------
export type CultivarValues = {
  scientificName?: string | null; nameAr?: string | null; nameEn?: string | null;
  localNames?: string | null; description?: string | null; origin?: string | null;
  sourceNote?: string | null; notes?: string | null;
};
export function CultivarForm({
  labels, messages, values, endpoint, method, redirectTo, submitLabel,
}: {
  labels: Record<string, string>;
  messages: Messages;
  values?: CultivarValues;
  endpoint: string; method: "POST" | "PATCH"; redirectTo: string; submitLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormShell
      error={error} busy={busy} submitLabel={submitLabel} messages={messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callApi(endpoint, method, {
            scientificName: str(f, "scientificName"), nameAr: str(f, "nameAr"),
            nameEn: str(f, "nameEn"), localNames: str(f, "localNames"),
            description: str(f, "description"), origin: str(f, "origin"),
            sourceNote: str(f, "sourceNote"), notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{labels.scientificName}</span><input name="scientificName" dir="ltr" defaultValue={values?.scientificName ?? "Phoenix dactylifera L."} /></label>
      <label className="field"><span>{labels.nameAr}</span><input name="nameAr" defaultValue={values?.nameAr ?? ""} /></label>
      <label className="field"><span>{labels.nameEn}</span><input name="nameEn" defaultValue={values?.nameEn ?? ""} /></label>
      <label className="field"><span>{labels.localNames}</span><input name="localNames" defaultValue={values?.localNames ?? ""} /></label>
      <label className="field"><span>{labels.description}</span><textarea name="description" rows={3} defaultValue={values?.description ?? ""} /></label>
      <label className="field"><span>{labels.origin}</span><input name="origin" defaultValue={values?.origin ?? ""} /></label>
      <label className="field"><span>{labels.sourceNote}</span><input name="sourceNote" defaultValue={values?.sourceNote ?? ""} /></label>
      <label className="field"><span>{labels.notes}</span><textarea name="notes" rows={3} defaultValue={values?.notes ?? ""} /></label>
    </FormShell>
  );
}

// ---------------- Delete ----------------
export function DeleteButton({
  endpoint, redirectTo, confirmLabel, deleteLabel, messages,
}: {
  endpoint: string;
  redirectTo?: string;
  confirmLabel: string;
  deleteLabel: string;
  messages: Messages;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {error ? (
        <div className="alert-error" role="alert" style={{ marginBlockStart: "0.75rem" }}>
          {messages[error] ?? messages["errors.generic"] ?? error}
        </div>
      ) : null}
      <button
        className="btn secondary" type="button" disabled={busy}
        onClick={async () => {
          if (!window.confirm(confirmLabel)) return;
          setBusy(true); setError(null);
          try {
            const r = await callApi(endpoint, "DELETE");
            if (!r.ok) return setError(r.messageKey ?? "errors.generic");
            if (redirectTo) router.push(redirectTo);
            router.refresh();
          } catch { setError("auth.network"); } finally { setBusy(false); }
        }}
      >
        {deleteLabel}
      </button>
    </>
  );
}
