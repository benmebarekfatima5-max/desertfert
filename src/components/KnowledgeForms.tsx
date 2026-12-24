"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { SelectOption } from "./FarmForms";

type Messages = Record<string, string>;
type Initial = Record<string, unknown>;

async function callJson(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    | { error?: { messageKey?: string } } | null;
  return { ok: res.ok, messageKey: data?.error?.messageKey };
}
const num = (f: FormData, n: string): number | null => {
  const v = String(f.get(n) ?? "").trim();
  if (v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const str = (f: FormData, n: string): string | undefined => {
  const v = String(f.get(n) ?? "").trim();
  return v === "" ? undefined : v;
};
const initStr = (v: unknown) => (typeof v === "string" ? v : "");
const initNum = (v: unknown) => (typeof v === "number" ? v : "");

function Shell({
  error, busy, submitLabel, messages, onSubmit, children,
}: {
  error: string | null; busy: boolean; submitLabel: string; messages: Messages;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void; children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} noValidate>
      {error ? (
        <div className="alert-error" role="alert">{messages[error] ?? messages["errors.generic"] ?? error}</div>
      ) : null}
      {children}
      <button className="btn" type="submit" disabled={busy}>
        {busy ? (messages["common.loading"] ?? submitLabel) : submitLabel}
      </button>
    </form>
  );
}

function TextField({ label, name, value, dir, textarea }: {
  label: string; name: string; value?: unknown; dir?: string; textarea?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {textarea ? (
        <textarea name={name} rows={3} defaultValue={initStr(value)} />
      ) : (
        <input name={name} dir={dir} defaultValue={initStr(value)} />
      )}
    </label>
  );
}
function NumField({ label, name, value, step }: {
  label: string; name: string; value?: unknown; step?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input name={name} type="number" step={step ?? "any"} min="0" dir="ltr" defaultValue={initNum(value)} />
    </label>
  );
}
function SelectField({ label, name, value, options, dir }: {
  label: string; name: string; value?: unknown; options: SelectOption[]; dir?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name={name} dir={dir} defaultValue={initStr(value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export type KnowledgeFormProps = {
  labels: Record<string, unknown>;
  messages: Messages;
  initial?: Initial;
  endpoint: string;
  method: "POST" | "PATCH";
  redirectTo: string;
  submitLabel: string;
  categoryOptions?: SelectOption[];
  physicalFormOptions?: SelectOption[];
  basisOptions?: SelectOption[];
  sourceTypeOptions?: SelectOption[];
  operatorOptions?: SelectOption[];
  actionOptions?: SelectOption[];
  referenceOptions?: { id: string; label: string }[];
  selectedReferenceIds?: string[];
};

export function FertilizerForm(p: KnowledgeFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const L = p.labels as Record<string, string>;
  const v = p.initial ?? {};
  return (
    <Shell error={error} busy={busy} submitLabel={p.submitLabel} messages={p.messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callJson(p.endpoint, p.method, {
            commercialName: String(f.get("commercialName") ?? ""),
            manufacturer: str(f, "manufacturer"), category: String(f.get("category") ?? "OTHER"),
            formulation: str(f, "formulation"), physicalForm: String(f.get("physicalForm") ?? "UNKNOWN"),
            percentageBasis: String(f.get("percentageBasis") ?? "UNKNOWN"),
            nPct: num(f, "nPct"), p2o5Pct: num(f, "p2o5Pct"), k2oPct: num(f, "k2oPct"),
            caPct: num(f, "caPct"), mgPct: num(f, "mgPct"), sPct: num(f, "sPct"),
            nGPerL: num(f, "nGPerL"), p2o5GPerL: num(f, "p2o5GPerL"), k2oGPerL: num(f, "k2oGPerL"),
            densityValue: num(f, "densityValue"), densityUnit: str(f, "densityUnit"),
            micronutrientsNote: str(f, "micronutrientsNote"), nutrientForms: str(f, "nutrientForms"),
            compositionNote: str(f, "compositionNote"), solubility: str(f, "solubility"),
            applicationMethod: str(f, "applicationMethod"), sourceDocument: str(f, "sourceDocument"),
            notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(p.redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <TextField label={L.commercialName} name="commercialName" value={v.commercialName} />
      <TextField label={L.manufacturer} name="manufacturer" value={v.manufacturer} />
      <SelectField label={L.category} name="category" value={v.category} options={p.categoryOptions ?? []} />
      <TextField label={L.formulation} name="formulation" value={v.formulation} dir="ltr" />
      <SelectField label={L.physicalForm} name="physicalForm" value={v.physicalForm ?? "UNKNOWN"} options={p.physicalFormOptions ?? []} />
      <SelectField label={L.percentageBasis} name="percentageBasis" value={v.percentageBasis ?? "UNKNOWN"} options={p.basisOptions ?? []} />
      <p className="muted">{L.basisMismatch}</p>
      <fieldset className="param-row">
        <legend>{L.basisMassPct}</legend>
        <NumField label={L.nPct} name="nPct" value={v.nPct} />
        <NumField label={L.p2o5Pct} name="p2o5Pct" value={v.p2o5Pct} />
        <NumField label={L.k2oPct} name="k2oPct" value={v.k2oPct} />
        <NumField label={L.caPct} name="caPct" value={v.caPct} />
        <NumField label={L.mgPct} name="mgPct" value={v.mgPct} />
        <NumField label={L.sPct} name="sPct" value={v.sPct} />
      </fieldset>
      <fieldset className="param-row">
        <legend>{L.basisMassVolume}</legend>
        <NumField label={L.nGPerL} name="nGPerL" value={v.nGPerL} />
        <NumField label={L.p2o5GPerL} name="p2o5GPerL" value={v.p2o5GPerL} />
        <NumField label={L.k2oGPerL} name="k2oGPerL" value={v.k2oGPerL} />
      </fieldset>
      <NumField label={L.density} name="densityValue" value={v.densityValue} />
      <TextField label={`${L.density} — unit`} name="densityUnit" value={v.densityUnit} dir="ltr" />
      <TextField label={L.micronutrients} name="micronutrientsNote" value={v.micronutrientsNote} textarea />
      <TextField label={L.nutrientForms} name="nutrientForms" value={v.nutrientForms} />
      <TextField label={L.compositionNote} name="compositionNote" value={v.compositionNote} textarea />
      <TextField label={L.solubility} name="solubility" value={v.solubility} />
      <TextField label={L.applicationMethodForm} name="applicationMethod" value={v.applicationMethod} />
      <TextField label={L.sourceDocument} name="sourceDocument" value={v.sourceDocument} />
      <TextField label={L.notes} name="notes" value={v.notes} textarea />
    </Shell>
  );
}

export function ReferenceForm(p: KnowledgeFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const L = p.labels as Record<string, string>;
  const v = p.initial ?? {};
  return (
    <Shell error={error} busy={busy} submitLabel={p.submitLabel} messages={p.messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callJson(p.endpoint, p.method, {
            title: str(f, "title"), citationText: String(f.get("citationText") ?? ""),
            authors: str(f, "authors"), year: num(f, "year"),
            publisherOrJournal: str(f, "publisherOrJournal"), doiOrUrl: str(f, "doiOrUrl"),
            sourceType: String(f.get("sourceType") ?? "INSTITUTION"), language: str(f, "language"),
            cropRelevance: str(f, "cropRelevance"), geoRelevance: str(f, "geoRelevance"),
            topics: str(f, "topics"), applicabilityNote: str(f, "applicabilityNote"),
            limitationsNote: str(f, "limitationsNote"), notes: str(f, "notes"),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(p.redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <TextField label={L.title} name="title" value={v.title} />
      <TextField label={`${L.citation} *`} name="citationText" value={v.citationText} textarea />
      <TextField label={L.authors} name="authors" value={v.authors} />
      <NumField label={L.year} name="year" value={v.year} step="1" />
      <TextField label={L.publisher} name="publisherOrJournal" value={v.publisherOrJournal} />
      <TextField label={L.doiOrUrl} name="doiOrUrl" value={v.doiOrUrl} dir="ltr" />
      <SelectField label={L.sourceType} name="sourceType" value={v.sourceType ?? "INSTITUTION"} options={p.sourceTypeOptions ?? []} />
      <TextField label={L.language} name="language" value={v.language} />
      <TextField label={L.cropRelevance} name="cropRelevance" value={v.cropRelevance} />
      <TextField label={L.geoRelevance} name="geoRelevance" value={v.geoRelevance} />
      <TextField label={L.topics} name="topics" value={v.topics} />
      <TextField label={L.applicability} name="applicabilityNote" value={v.applicabilityNote} textarea />
      <TextField label={L.limitations} name="limitationsNote" value={v.limitationsNote} textarea />
      <TextField label={L.notes} name="notes" value={v.notes} textarea />
    </Shell>
  );
}

export function RuleForm(p: KnowledgeFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const L = p.labels as Record<string, string>;
  const v = p.initial ?? {};
  const selected = new Set(p.selectedReferenceIds ?? []);
  return (
    <Shell error={error} busy={busy} submitLabel={p.submitLabel} messages={p.messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        try {
          const r = await callJson(p.endpoint, p.method, {
            code: String(f.get("code") ?? ""), titleAr: str(f, "titleAr"), titleEn: str(f, "titleEn"),
            description: str(f, "description"), nutrient: str(f, "nutrient"), growthStage: str(f, "growthStage"),
            parameter: String(f.get("parameter") ?? ""), operator: String(f.get("operator") ?? "GT"),
            thresholdMin: num(f, "thresholdMin"), thresholdMax: num(f, "thresholdMax"),
            unit: String(f.get("unit") ?? ""), conditionsNote: str(f, "conditionsNote"),
            limitationsNote: str(f, "limitationsNote"), inputVariablesJson: str(f, "inputVariablesJson"),
            conditionJson: str(f, "conditionJson"), actionType: String(f.get("actionType") ?? "FLAG"),
            validFrom: str(f, "validFrom"), validTo: str(f, "validTo"),
            referenceIds: f.getAll("referenceIds").map(String),
          });
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(p.redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <TextField label={L.code} name="code" value={v.code} dir="ltr" />
      <TextField label={L.titleAr} name="titleAr" value={v.titleAr} />
      <TextField label={L.titleEn} name="titleEn" value={v.titleEn} />
      <TextField label={L.description} name="description" value={v.description} textarea />
      <TextField label={L.nutrient} name="nutrient" value={v.nutrient} dir="ltr" />
      <TextField label={L.growthStage} name="growthStage" value={v.growthStage} />
      <TextField label={`${L.parameter} *`} name="parameter" value={v.parameter} dir="ltr" />
      <SelectField label={L.operator} name="operator" value={v.operator ?? "GT"} options={p.operatorOptions ?? []} dir="ltr" />
      <NumField label={L.thresholdMin} name="thresholdMin" value={v.thresholdMin} />
      <NumField label={L.thresholdMax} name="thresholdMax" value={v.thresholdMax} />
      <TextField label={`${L.unitField} *`} name="unit" value={v.unit} dir="ltr" />
      <SelectField label={L.actionType} name="actionType" value={v.actionType ?? "FLAG"} options={p.actionOptions ?? []} dir="ltr" />
      <TextField label={L.conditionsNote} name="conditionsNote" value={v.conditionsNote} textarea />
      <TextField label={L.limitationsNote} name="limitationsNote" value={v.limitationsNote} textarea />
      <TextField label={L.inputVariables} name="inputVariablesJson" value={v.inputVariablesJson} dir="ltr" textarea />
      <TextField label={L.conditionJson} name="conditionJson" value={v.conditionJson} dir="ltr" textarea />
      <label className="field"><span>{L.validFrom}</span><input name="validFrom" type="date" dir="ltr" defaultValue={initStr(v.validFrom).slice(0, 10)} /></label>
      <label className="field"><span>{L.validTo}</span><input name="validTo" type="date" dir="ltr" defaultValue={initStr(v.validTo).slice(0, 10)} /></label>
      <fieldset className="param-row">
        <legend>{L.references} *</legend>
        {(p.referenceOptions ?? []).length === 0 ? <p className="muted">{L.emptyReferences}</p> : null}
        {(p.referenceOptions ?? []).map((o) => (
          <label key={o.id} className="field" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input type="checkbox" name="referenceIds" value={o.id} defaultChecked={selected.has(o.id)} style={{ width: "auto", minHeight: 0 }} />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
    </Shell>
  );
}

export function StatusAction({
  endpoint, body, label, confirmLabel, messages, danger,
}: {
  endpoint: string;
  body: Record<string, unknown>;
  label: string;
  confirmLabel?: string;
  messages: Messages;
  danger?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {error ? (
        <div className="alert-error" role="alert">{messages[error] ?? messages["errors.generic"] ?? error}</div>
      ) : null}
      <button
        className={`btn ${danger ? "secondary" : ""}`} type="button" disabled={busy}
        onClick={async () => {
          if (confirmLabel && !window.confirm(confirmLabel)) return;
          setBusy(true); setError(null);
          try {
            const r = await callJson(endpoint, "POST", body);
            if (!r.ok) return setError(r.messageKey ?? "errors.generic");
            router.refresh();
          } catch { setError("auth.network"); } finally { setBusy(false); }
        }}
      >
        {label}
      </button>
    </>
  );
}
