"use client";

import { useStore } from "@/lib/store";
import styles from "./ProgressBar.module.css";

const STEPS = [
  { n: 1, label: "Audit" },
  { n: 2, label: "Simulate" },
  { n: 3, label: "Arbitrate" },
  { n: 4, label: "Charter" },
  { n: 5, label: "Gate" },
];

export default function ProgressBar() {
  const currentStep = useStore((s) => s.currentStep);
  if (currentStep === 0) return null;

  return (
    <nav className={styles.bar}>
      {STEPS.map((step, i) => {
        const done = currentStep > step.n;
        const active = currentStep === step.n;
        return (
          <div key={step.n} className={styles.step}>
            <div
              className={`${styles.circle} ${
                done ? styles.circleDone : active ? styles.circleActive : styles.circleIdle
              }`}
            >
              {done ? "✓" : step.n}
            </div>
            <span
              className={`${styles.label} ${
                done ? styles.labelDone : active ? styles.labelActive : styles.labelIdle
              }`}
            >
              {step.label}
            </span>
            {i < STEPS.length - 1 && (
              <div className={`${styles.connector} ${done ? styles.connectorDone : ""}`} />
            )}
          </div>
        );
      })}
    </nav>
  );
}
