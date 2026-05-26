import type { ClassificationResult } from "../lib/rules";
import { RiskBadge } from "./RiskBadge";

export function LivePanel({ result }: { result: ClassificationResult }) {
  return (
    <aside className="bg-card rounded-card shadow-card p-6 sticky top-6">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral mb-2">
        Live risk classification
      </div>
      <div className="mb-4">
        <RiskBadge tier={result.tier} large />
      </div>

      {result.triggered.length === 0 ? (
        <p className="text-sm text-neutral">
          No risk triggers fired. Client will be classified <strong>LOW</strong>.
        </p>
      ) : (
        <>
          <p className="text-xs uppercase tracking-wide text-neutral mb-2 font-medium">
            Triggered rules ({result.triggered.length})
          </p>
          <ul className="space-y-2">
            {result.triggered.map((t) => (
              <li
                key={t.id}
                className="text-sm border-l-4 pl-3 py-1"
                style={{
                  borderColor: t.tier === "HIGH" ? "#9B2226" : "#E09F3E",
                }}
              >
                <div className="font-medium text-body">{t.reason}</div>
                <div className="text-xs text-neutral mt-0.5">Rule {t.id}</div>
              </li>
            ))}
          </ul>
        </>
      )}

      {result.tier === "HIGH" && (
        <div className="mt-4 p-3 bg-error/10 border border-error/30 rounded text-xs text-error">
          <strong>EDD required.</strong> Senior compliance sign-off needed
          before this relationship can be activated.
        </div>
      )}
    </aside>
  );
}
