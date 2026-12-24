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
function num(f: FormData, n: string): number | null {
  const v = String(f.get(n) ?? "").trim();
  if (v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}
function str(f: FormData, n: string): string | undefined {
  const v = String(f.get(n) ?? "").trim();
  return v === "" ? undefined : v;
}
function sel(f: FormData, n: string): string | undefined {
  const v = String(f.get(n) ?? "").trim();
  return v === "" ? undefined : v;
}
function initNum(v: unknown): string | number {
  return typeof v === "number" ? v : "";
}
function initStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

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

type RowProps = {
  legend: string;
  valueName: string; valueDefault?: unknown;
  unitName?: string; unitDefault?: unknown; unitOptions?: string[]; unitLabel: string;
  statusName: string; statusDefault?: string; statusOptions: SelectOption[]; statusLabel: string;
  methodName?: string; methodDefault?: unknown; methodLabel?: string;
  step?: string; requiredPh?: boolean;
};
function Row(r: RowProps) {
  return (
    <fieldset className="param-row">
      <legend>{r.legend}</legend>
      <label className="field">
        <span>{r.legend}</span>
        <input name={r.valueName} type="number" step={r.step ?? "any"} min="0" dir="ltr" defaultValue={initNum(r.valueDefault)} />
      </label>
      {r.unitName && r.unitOptions ? (
        <label className="field">
          <span>{r.unitLabel}</span>
          <select name={r.unitName} dir="ltr" defaultValue={initStr(r.unitDefault) || r.unitOptions[0]}>
            {r.unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
      ) : null}
      <label className="field">
        <span>{r.statusLabel}</span>
        <select name={r.statusName} defaultValue={r.statusDefault ?? "MISSING"}>
          {r.statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      {r.methodName ? (
        <label className="field">
          <span>{r.methodLabel}</span>
          <input name={r.methodName} defaultValue={initStr(r.methodDefault)} />
        </label>
      ) : null}
    </fieldset>
  );
}

export type SoilFormProps = {
  labels: Record<string, string>;
  messages: Messages;
  initial?: Initial;
  endpoint: string;
  redirectTo: string;
  submitLabel: string;
  statusOptions: SelectOption[];
  ecMethodOptions: SelectOption[];
  ecUnitOptions: string[];
  soilUnitOptions: string[];
  waterUnitOptions: string[];
};

export function SoilAnalysisForm(p: SoilFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const L = p.labels;
  const v = p.initial ?? {};
  const sampled = typeof v.sampledAt === "string" ? v.sampledAt.slice(0, 10) : "";

  return (
    <Shell
      error={error} busy={busy} submitLabel={p.submitLabel} messages={p.messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        const body = {
          sampledAt: String(f.get("sampledAt") ?? ""),
          labName: str(f, "labName"), reportRef: str(f, "reportRef"), notes: str(f, "notes"),
          ecValue: num(f, "ecValue"), ecStatus: sel(f, "ecStatus"), ecUnit: sel(f, "ecUnit"),
          ecMethod: sel(f, "ecMethod"), extractionRatio: str(f, "extractionRatio"),
          ecE: num(f, "ecE"), ecEStatus: sel(f, "ecEStatus"), ecEUnit: sel(f, "ecEUnit"),
          ecESource: sel(f, "ecESource"), ecEDerivationNote: str(f, "ecEDerivationNote"),
          ph: num(f, "ph"), phStatus: sel(f, "phStatus"), phMethod: str(f, "phMethod"),
          organicMatterPct: num(f, "organicMatterPct"), organicMatterStatus: sel(f, "organicMatterStatus"),
          organicMatterUnit: sel(f, "organicMatterUnit"),
          textureClass: str(f, "textureClass"), textureStatus: sel(f, "textureStatus"), textureNote: str(f, "textureNote"),
          availableN: num(f, "availableN"), availableNStatus: sel(f, "availableNStatus"), availableNUnit: sel(f, "availableNUnit"), nitrogenMethod: str(f, "nitrogenMethod"),
          availableP: num(f, "availableP"), availablePStatus: sel(f, "availablePStatus"), availablePUnit: sel(f, "availablePUnit"), phosphorusMethod: str(f, "phosphorusMethod"),
          availableK: num(f, "availableK"), availableKStatus: sel(f, "availableKStatus"), availableKUnit: sel(f, "availableKUnit"), potassiumMethod: str(f, "potassiumMethod"),
          calcium: num(f, "calcium"), calciumStatus: sel(f, "calciumStatus"), calciumUnit: sel(f, "calciumUnit"),
          magnesium: num(f, "magnesium"), magnesiumStatus: sel(f, "magnesiumStatus"), magnesiumUnit: sel(f, "magnesiumUnit"),
          sodium: num(f, "sodium"), sodiumStatus: sel(f, "sodiumStatus"), sodiumUnit: sel(f, "sodiumUnit"),
          chloride: num(f, "chloride"), chlorideStatus: sel(f, "chlorideStatus"), chlorideUnit: sel(f, "chlorideUnit"),
          sar: num(f, "sar"), sarStatus: sel(f, "sarStatus"), sarSource: sel(f, "sarSource"),
          samplingDepthCm: num(f, "samplingDepthCm"), samplingDepthStatus: sel(f, "samplingDepthStatus"),
        };
        try {
          const r = await callJson(p.endpoint, "POST", body);
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(p.redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{L.sampledAt}</span><input name="sampledAt" type="date" dir="ltr" required defaultValue={sampled} /></label>
      <label className="field"><span>{L.labName}</span><input name="labName" defaultValue={initStr(v.labName)} /></label>
      <label className="field"><span>{L.reportRef}</span><input name="reportRef" dir="ltr" defaultValue={initStr(v.reportRef)} /></label>

      <p className="alert-error" style={{ background: "#fdf6e3", borderColor: "#c9a227", color: "#6b5410" }}>{L.ecNotInterchangeable}</p>
      <Row legend={L.ec} valueName="ecValue" valueDefault={v.ecValue}
        unitName="ecUnit" unitDefault={v.ecUnit} unitOptions={p.ecUnitOptions} unitLabel={L.unit}
        statusName="ecStatus" statusDefault={initStr(v.ecStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <label className="field">
        <span>{L.ecMethod}</span>
        <select name="ecMethod" dir="ltr" defaultValue={initStr(v.ecMethod) || "UNKNOWN"}>
          {p.ecMethodOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{L.extractionRatio}</span><input name="extractionRatio" dir="ltr" defaultValue={initStr(v.extractionRatio)} /></label>

      <Row legend={L.ecE} valueName="ecE" valueDefault={v.ecE}
        unitName="ecEUnit" unitDefault={v.ecEUnit} unitOptions={p.ecUnitOptions} unitLabel={L.unit}
        statusName="ecEStatus" statusDefault={initStr(v.ecEStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <label className="field">
        <span>{L.ecESource}</span>
        <select name="ecESource" defaultValue={initStr(v.ecESource) || "MEASURED"}>
          <option value="MEASURED">{L.ecESourceMeasured}</option>
          <option value="DERIVED_FROM_EC">{L.ecESourceDerived}</option>
        </select>
      </label>
      <label className="field"><span>{L.ecEDerivationNote}</span><input name="ecEDerivationNote" defaultValue={initStr(v.ecEDerivationNote)} /></label>

      <Row legend={L.ph} valueName="ph" valueDefault={v.ph}
        statusName="phStatus" statusDefault={initStr(v.phStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} unitLabel={L.unit}
        methodName="phMethod" methodDefault={v.phMethod} methodLabel={L.phMethod} />
      <Row legend={L.organicMatter} valueName="organicMatterPct" valueDefault={v.organicMatterPct}
        unitName="organicMatterUnit" unitDefault={v.organicMatterUnit} unitOptions={["%", "g/kg"]} unitLabel={L.unit}
        statusName="organicMatterStatus" statusDefault={initStr(v.organicMatterStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <fieldset className="param-row">
        <legend>{L.textureClass}</legend>
        <label className="field"><span>{L.textureClass}</span><input name="textureClass" defaultValue={initStr(v.textureClass)} /></label>
        <label className="field">
          <span>{L.status}</span>
          <select name="textureStatus" defaultValue={initStr(v.textureStatus) || "MISSING"}>
            {p.statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="field"><span>{L.textureNote ?? L.notes}</span><input name="textureNote" defaultValue={initStr(v.textureNote)} /></label>
      </fieldset>

      <Row legend={L.availableN} valueName="availableN" valueDefault={v.availableN}
        unitName="availableNUnit" unitDefault={v.availableNUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="availableNStatus" statusDefault={initStr(v.availableNStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status}
        methodName="nitrogenMethod" methodDefault={v.nitrogenMethod} methodLabel={L.nitrogenMethod} />
      <Row legend={L.availableP} valueName="availableP" valueDefault={v.availableP}
        unitName="availablePUnit" unitDefault={v.availablePUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="availablePStatus" statusDefault={initStr(v.availablePStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status}
        methodName="phosphorusMethod" methodDefault={v.phosphorusMethod} methodLabel={L.phosphorusMethod} />
      <Row legend={L.availableK} valueName="availableK" valueDefault={v.availableK}
        unitName="availableKUnit" unitDefault={v.availableKUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="availableKStatus" statusDefault={initStr(v.availableKStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status}
        methodName="potassiumMethod" methodDefault={v.potassiumMethod} methodLabel={L.potassiumMethod} />

      <Row legend={L.calcium} valueName="calcium" valueDefault={v.calcium}
        unitName="calciumUnit" unitDefault={v.calciumUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="calciumStatus" statusDefault={initStr(v.calciumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.magnesium} valueName="magnesium" valueDefault={v.magnesium}
        unitName="magnesiumUnit" unitDefault={v.magnesiumUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="magnesiumStatus" statusDefault={initStr(v.magnesiumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.sodium} valueName="sodium" valueDefault={v.sodium}
        unitName="sodiumUnit" unitDefault={v.sodiumUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="sodiumStatus" statusDefault={initStr(v.sodiumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.chloride} valueName="chloride" valueDefault={v.chloride}
        unitName="chlorideUnit" unitDefault={v.chlorideUnit} unitOptions={p.soilUnitOptions} unitLabel={L.unit}
        statusName="chlorideStatus" statusDefault={initStr(v.chlorideStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />

      <Row legend={L.sar} valueName="sar" valueDefault={v.sar}
        statusName="sarStatus" statusDefault={initStr(v.sarStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} unitLabel={L.unit} />
      <label className="field">
        <span>{L.sarSource}</span>
        <select name="sarSource" defaultValue={initStr(v.sarSource)}>
          <option value="">{L.sarAuto}</option>
          <option value="LAB">{L.sarLab}</option>
          <option value="COMPUTED">{L.sarComputed}</option>
        </select>
      </label>

      <Row legend={L.samplingDepth} valueName="samplingDepthCm" valueDefault={v.samplingDepthCm}
        statusName="samplingDepthStatus" statusDefault={initStr(v.samplingDepthStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} unitLabel={L.unit} />
      <label className="field"><span>{L.notes}</span><textarea name="notes" rows={3} defaultValue={initStr(v.notes)} /></label>
    </Shell>
  );
}

export type WaterFormProps = SoilFormProps;

export function WaterAnalysisForm(p: WaterFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const L = p.labels;
  const v = p.initial ?? {};
  const sampled = typeof v.sampledAt === "string" ? v.sampledAt.slice(0, 10) : "";

  return (
    <Shell
      error={error} busy={busy} submitLabel={p.submitLabel} messages={p.messages}
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const f = new FormData(e.currentTarget);
        const body = {
          sampledAt: String(f.get("sampledAt") ?? ""),
          labName: str(f, "labName"), reportRef: str(f, "reportRef"), notes: str(f, "notes"),
          ecW: num(f, "ecW"), ecWStatus: sel(f, "ecWStatus"), ecWUnit: sel(f, "ecWUnit"),
          ph: num(f, "ph"), phStatus: sel(f, "phStatus"), phMethod: str(f, "phMethod"),
          sodium: num(f, "sodium"), sodiumStatus: sel(f, "sodiumStatus"), sodiumUnit: sel(f, "sodiumUnit"),
          calcium: num(f, "calcium"), calciumStatus: sel(f, "calciumStatus"), calciumUnit: sel(f, "calciumUnit"),
          magnesium: num(f, "magnesium"), magnesiumStatus: sel(f, "magnesiumStatus"), magnesiumUnit: sel(f, "magnesiumUnit"),
          chloride: num(f, "chloride"), chlorideStatus: sel(f, "chlorideStatus"), chlorideUnit: sel(f, "chlorideUnit"),
          bicarbonate: num(f, "bicarbonate"), bicarbonateStatus: sel(f, "bicarbonateStatus"), bicarbonateUnit: sel(f, "bicarbonateUnit"),
          sulfate: num(f, "sulfate"), sulfateStatus: sel(f, "sulfateStatus"), sulfateUnit: sel(f, "sulfateUnit"),
          sar: num(f, "sar"), sarStatus: sel(f, "sarStatus"), sarSource: sel(f, "sarSource"),
        };
        try {
          const r = await callJson(p.endpoint, "POST", body);
          if (!r.ok) return setError(r.messageKey ?? "errors.generic");
          router.push(p.redirectTo); router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      <label className="field"><span>{L.sampledAt}</span><input name="sampledAt" type="date" dir="ltr" required defaultValue={sampled} /></label>
      <label className="field"><span>{L.labName}</span><input name="labName" defaultValue={initStr(v.labName)} /></label>
      <label className="field"><span>{L.reportRef}</span><input name="reportRef" dir="ltr" defaultValue={initStr(v.reportRef)} /></label>

      <Row legend={L.ecW} valueName="ecW" valueDefault={v.ecW}
        unitName="ecWUnit" unitDefault={v.ecWUnit} unitOptions={p.ecUnitOptions} unitLabel={L.unit}
        statusName="ecWStatus" statusDefault={initStr(v.ecWStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.ph} valueName="ph" valueDefault={v.ph}
        statusName="phStatus" statusDefault={initStr(v.phStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} unitLabel={L.unit}
        methodName="phMethod" methodDefault={v.phMethod} methodLabel={L.phMethod} />
      <Row legend={L.sodium} valueName="sodium" valueDefault={v.sodium}
        unitName="sodiumUnit" unitDefault={v.sodiumUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="sodiumStatus" statusDefault={initStr(v.sodiumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.calcium} valueName="calcium" valueDefault={v.calcium}
        unitName="calciumUnit" unitDefault={v.calciumUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="calciumStatus" statusDefault={initStr(v.calciumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.magnesium} valueName="magnesium" valueDefault={v.magnesium}
        unitName="magnesiumUnit" unitDefault={v.magnesiumUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="magnesiumStatus" statusDefault={initStr(v.magnesiumStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.chloride} valueName="chloride" valueDefault={v.chloride}
        unitName="chlorideUnit" unitDefault={v.chlorideUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="chlorideStatus" statusDefault={initStr(v.chlorideStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.bicarbonate} valueName="bicarbonate" valueDefault={v.bicarbonate}
        unitName="bicarbonateUnit" unitDefault={v.bicarbonateUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="bicarbonateStatus" statusDefault={initStr(v.bicarbonateStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />
      <Row legend={L.sulfate} valueName="sulfate" valueDefault={v.sulfate}
        unitName="sulfateUnit" unitDefault={v.sulfateUnit} unitOptions={p.waterUnitOptions} unitLabel={L.unit}
        statusName="sulfateStatus" statusDefault={initStr(v.sulfateStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} />

      <Row legend={L.sar} valueName="sar" valueDefault={v.sar}
        statusName="sarStatus" statusDefault={initStr(v.sarStatus) || "MISSING"} statusOptions={p.statusOptions} statusLabel={L.status} unitLabel={L.unit} />
      <label className="field">
        <span>{L.sarSource}</span>
        <select name="sarSource" defaultValue={initStr(v.sarSource)}>
          <option value="">{L.sarAuto}</option>
          <option value="LAB">{L.sarLab}</option>
          <option value="COMPUTED">{L.sarComputed}</option>
        </select>
      </label>
      <label className="field"><span>{L.notes}</span><textarea name="notes" rows={3} defaultValue={initStr(v.notes)} /></label>
    </Shell>
  );
}

export function AttachmentUpload({
  endpoint, labels, messages,
}: {
  endpoint: string;
  labels: { attachFile: string; upload: string };
  messages: Messages;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        const fd = new FormData(e.currentTarget);
        try {
          const res = await fetch(endpoint, { method: "POST", body: fd });
          const data = (await res.json().catch(() => null)) as { error?: { messageKey?: string } } | null;
          if (!res.ok) return setError(data?.error?.messageKey ?? "errors.generic");
          router.refresh();
        } catch { setError("auth.network"); } finally { setBusy(false); }
      }}
    >
      {error ? (
        <div className="alert-error" role="alert">{messages[error] ?? messages["errors.generic"] ?? error}</div>
      ) : null}
      <label className="field">
        <span>{labels.attachFile}</span>
        <input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required />
      </label>
      <button className="btn" type="submit" disabled={busy}>{labels.upload}</button>
    </form>
  );
}
