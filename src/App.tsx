import { useEffect, useState } from "react";
import { loadOnboardingCsv } from "./lib/csv";
import { RULES_VERSION, type ClientRecord } from "./lib/rules";
import { IntakeForm } from "./components/IntakeForm";
import { AuditView } from "./components/AuditView";
import { Remediation } from "./components/Remediation";

type Tab = "intake" | "audit" | "remediation";

interface NewAssessment extends ClientRecord {
  submitted_at: string;
  client_id: string;
}

const TABS: { id: Tab; label: string; persona: string }[] = [
  { id: "intake", label: "New assessment", persona: "Relationship Manager" },
  { id: "audit", label: "Audit view", persona: "Internal Auditor" },
  { id: "remediation", label: "Remediation queue", persona: "Head of Compliance" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("intake");
  const [historical, setHistorical] = useState<ClientRecord[]>([]);
  const [submitted, setSubmitted] = useState<NewAssessment[]>(() => {
    try { return JSON.parse(localStorage.getItem("sentinel.submissions") || "[]"); }
    catch { return []; }
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadOnboardingCsv(`${import.meta.env.BASE_URL}data/client_onboarding.csv`)
      .then((rows) => { setHistorical(rows); setLoading(false); })
      .catch((e) => { setLoadError(String(e)); setLoading(false); });
  }, []);

  useEffect(() => {
    localStorage.setItem("sentinel.submissions", JSON.stringify(submitted));
  }, [submitted]);

  const onSubmit = (r: ClientRecord) => {
    const next: NewAssessment = {
      ...r,
      client_id: `CLT-NEW-${String(submitted.length + 1).padStart(3, "0")}`,
      submitted_at: new Date().toISOString(),
    };
    setSubmitted((s) => [next, ...s]);
  };

  const all = [...submitted, ...historical];

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="bg-primary text-white">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-baseline gap-3">
            <span className="text-[22px] font-bold tracking-tight">Halcyon Capital Partners</span>
            <span className="text-sm text-white/70">SENTINEL Onboarding</span>
          </div>
          <div className="text-xs text-white/60">{RULES_VERSION}</div>
        </div>
        <nav className="max-w-[1280px] mx-auto px-6 flex gap-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? "border-white text-white"
                  : "border-transparent text-white/60 hover:text-white"
              }`}>
              {t.label}
              <span className="block text-[10px] text-white/40 font-normal mt-0.5">
                {t.persona}
              </span>
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-6">
        {loading && <div className="text-neutral">Loading onboarding records…</div>}
        {loadError && (
          <div className="bg-error/10 border border-error/30 rounded p-4 text-error">
            Failed to load CSV: {loadError}
          </div>
        )}

        {!loading && !loadError && (
          <>
            {tab === "intake" && <IntakeForm onSubmit={onSubmit} />}
            {tab === "audit" && <AuditView records={all} />}
            {tab === "remediation" && <Remediation records={all} />}
          </>
        )}
      </main>

      <footer className="max-w-[1280px] mx-auto px-6 py-4 text-xs text-neutral">
        Prototype · CSV loaded client-side · New submissions persisted to localStorage ·
        In production, every submission would be an immutable event with cryptographic
        attestation in a central audit store.
      </footer>
    </div>
  );
}
