"use client";

interface GateBadgeProps {
  decision: "PASS" | "BLOCK" | "CONDITIONAL";
}

const CONFIG = {
  PASS: { color: "var(--teal)", label: "APPROVED", icon: "✓" },
  BLOCK: { color: "var(--red)", label: "BLOCKED", icon: "✕" },
  CONDITIONAL: { color: "var(--amber)", label: "CONDITIONAL", icon: "⚠" },
};

export default function GateBadge({ decision }: GateBadgeProps) {
  const cfg = CONFIG[decision];
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
      }}
    >
      <div
        style={{
          fontSize: 96,
          fontFamily: "var(--font-space-mono), monospace",
          fontWeight: 700,
          color: cfg.color,
          textShadow: `0 0 40px ${cfg.color}44`,
          letterSpacing: "-2px",
          transition: "all 0.4s ease",
        }}
      >
        {cfg.icon}
      </div>
      <div
        style={{
          fontSize: 48,
          fontFamily: "var(--font-space-mono), monospace",
          fontWeight: 700,
          color: cfg.color,
          letterSpacing: "4px",
          transition: "all 0.4s ease",
        }}
      >
        {cfg.label}
      </div>
    </div>
  );
}
