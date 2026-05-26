import type { RiskTier } from "../lib/rules";

const STYLES: Record<RiskTier, string> = {
  LOW: "bg-success text-white",
  MEDIUM: "bg-warning text-white",
  HIGH: "bg-error text-white",
};

export function RiskBadge({ tier, large = false }: { tier: RiskTier; large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center font-semibold rounded ${
        large ? "px-4 py-2 text-lg" : "px-2.5 py-1 text-xs"
      } ${STYLES[tier]}`}
    >
      {tier}
    </span>
  );
}
