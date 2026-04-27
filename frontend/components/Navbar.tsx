"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import styles from "./Navbar.module.css";

const STEPS = [
  { n: 1, label: "Audit",     href: "/audit" },
  { n: 2, label: "Simulate",  href: "/simulation" },
  { n: 3, label: "Arbitrate", href: "/arbitration" },
  { n: 4, label: "Charter",   href: "/charter" },
  { n: 5, label: "Gate",      href: "/gate" },
];

export default function Navbar() {
  const currentStep = useStore((s) => s.currentStep);
  const reset = useStore((s) => s.reset);
  const inFlow = currentStep > 0;

  return (
    <nav className={styles.nav}>
      <Link href="/" className={styles.logo}>
        <span className={styles.logoIcon}>⚖</span>
        <span className={styles.logoText}>JUSTITIA</span>
      </Link>

      {inFlow && (
        <div className={styles.steps}>
          {STEPS.map((step, i) => {
            const done = currentStep > step.n;
            const active = currentStep === step.n;
            return (
              <div key={step.n} className={styles.stepWrap}>
                <div className={`${styles.circle} ${done ? styles.done : active ? styles.active : styles.idle}`}>
                  {done ? "✓" : step.n}
                </div>
                <span className={`${styles.label} ${done ? styles.labelDone : active ? styles.labelActive : styles.labelIdle}`}>
                  {step.label}
                </span>
                {i < STEPS.length - 1 && (
                  <div className={`${styles.connector} ${done ? styles.connectorDone : ""}`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className={styles.right}>
        {inFlow ? (
          <Link href="/audit" onClick={reset} className={styles.newAudit}>
            New Audit
          </Link>
        ) : (
          <Link href="/audit" className={styles.startBtn}>
            Start Audit
          </Link>
        )}
      </div>
    </nav>
  );
}
