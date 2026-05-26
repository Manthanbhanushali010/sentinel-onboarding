import { useMemo, useState } from "react";
import { classify, type ClientRecord } from "../lib/rules";
import { LivePanel } from "./LivePanel";

const COUNTRIES = [
  "United Kingdom", "Netherlands", "Germany", "France", "Australia", "Japan",
  "Singapore", "Canada", "China", "UAE", "Brazil", "Turkey", "South Africa",
  "Mexico", "Russia", "Belarus", "Venezuela",
];
const FUND_SOURCES = [
  "Employment", "Business Income", "Investment Returns", "Inheritance",
  "Property Sale", "Pension", "Gift", "Other",
];
const BRANCHES = ["Canary Wharf", "Mayfair", "Edinburgh", "Manchester"];

const EMPTY: ClientRecord = {
  branch: "Canary Wharf",
  onboarding_date: new Date().toISOString().slice(0, 10),
  client_name: "",
  client_type: "INDIVIDUAL",
  country_of_tax_residence: "United Kingdom",
  annual_income: "",
  source_of_funds: "Employment",
  pep_status: false,
  sanctions_screening_match: false,
  adverse_media_flag: false,
  relationship_manager: "",
  documentation_complete: false,
};

function Field({
  label, required, children,
}: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-body mb-1.5">
        {label}{required && <span className="text-error ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

const inputCls =
  "w-full px-3 py-2.5 border border-neutral/30 rounded-md text-[15px] " +
  "focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary " +
  "bg-white";

interface Props {
  onSubmit: (r: ClientRecord) => void;
}

export function IntakeForm({ onSubmit }: Props) {
  const [r, setR] = useState<ClientRecord>(EMPTY);
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const result = useMemo(() => classify(r), [r]);

  const update = <K extends keyof ClientRecord>(k: K, v: ClientRecord[K]) =>
    setR((prev) => ({ ...prev, [k]: v }));

  const missing: string[] = [];
  if (!r.client_name.trim()) missing.push("client name");
  if (r.annual_income === "" || r.annual_income < 0) missing.push("annual income");
  if (!r.relationship_manager.trim()) missing.push("relationship manager");

  const canSubmit = missing.length === 0;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit(r);
    setJustSaved(r.client_name);
    setR(EMPTY);
    setTimeout(() => setJustSaved(null), 4000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 bg-card rounded-card shadow-card p-6">
        <h2 className="text-[18px] font-semibold text-body mb-1">New client assessment</h2>
        <p className="text-sm text-neutral mb-6">
          Risk classification is computed automatically as you complete the form. The RM
          cannot override it — defensible by design.
        </p>

        {justSaved && (
          <div className="mb-4 p-3 bg-success/10 border border-success/30 rounded text-sm text-success">
            ✓ Assessment for <strong>{justSaved}</strong> saved with timestamped audit trail.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Client name" required>
            <input className={inputCls} value={r.client_name}
              onChange={(e) => update("client_name", e.target.value)} />
          </Field>
          <Field label="Branch" required>
            <select className={inputCls} value={r.branch}
              onChange={(e) => update("branch", e.target.value)}>
              {BRANCHES.map((b) => <option key={b}>{b}</option>)}
            </select>
          </Field>
          <Field label="Client type" required>
            <div className="flex gap-2">
              {(["INDIVIDUAL", "ENTITY"] as const).map((t) => (
                <button key={t} type="button"
                  onClick={() => update("client_type", t)}
                  className={`flex-1 py-2.5 rounded-md border font-medium ${
                    r.client_type === t
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-body border-neutral/30"
                  }`}>{t}</button>
              ))}
            </div>
          </Field>
          <Field label="Country of tax residence" required>
            <select className={inputCls} value={r.country_of_tax_residence}
              onChange={(e) => update("country_of_tax_residence", e.target.value)}>
              {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Annual income (GBP)" required>
            <input type="number" inputMode="numeric" className={inputCls}
              value={r.annual_income}
              onChange={(e) => update("annual_income", e.target.value === "" ? "" : Number(e.target.value))} />
          </Field>
          <Field label="Source of funds" required>
            <select className={inputCls} value={r.source_of_funds}
              onChange={(e) => update("source_of_funds", e.target.value)}>
              {FUND_SOURCES.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Relationship manager" required>
            <input className={inputCls} value={r.relationship_manager}
              placeholder="e.g. R. Patel"
              onChange={(e) => update("relationship_manager", e.target.value)} />
          </Field>
          <Field label="Onboarding date">
            <input type="date" className={inputCls} value={r.onboarding_date}
              onChange={(e) => update("onboarding_date", e.target.value)} />
          </Field>
        </div>

        <div className="mt-6">
          <div className="text-[13px] font-medium text-body mb-2">Screening flags</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {([
              ["pep_status", "PEP status"],
              ["sanctions_screening_match", "Sanctions match"],
              ["adverse_media_flag", "Adverse media"],
            ] as const).map(([key, label]) => (
              <label key={key}
                className={`flex items-center gap-3 px-4 py-3 border rounded-md cursor-pointer ${
                  r[key] ? "bg-error/10 border-error" : "bg-white border-neutral/30"
                }`}>
                <input type="checkbox" className="w-5 h-5"
                  checked={r[key]}
                  onChange={(e) => update(key, e.target.checked)} />
                <span className="font-medium">{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" className="w-5 h-5"
              checked={r.documentation_complete}
              onChange={(e) => update("documentation_complete", e.target.checked)} />
            <span className="font-medium">Documentation complete</span>
          </label>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <button onClick={submit} disabled={!canSubmit}
            className={`px-6 py-3 rounded-md font-semibold text-white ${
              canSubmit ? "bg-primary hover:bg-primary-light" : "bg-neutral cursor-not-allowed"
            }`}>
            Submit assessment
          </button>
          {!canSubmit && (
            <span className="text-sm text-warning">
              Missing required fields: {missing.join(", ")}
            </span>
          )}
        </div>
      </div>

      <LivePanel result={result} />
    </div>
  );
}
