"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { checkGate } from "@/lib/api";
import CharterViewer from "@/components/CharterViewer";
import styles from "./page.module.css";

export default function CharterPage() {
  const router = useRouter();
  const { charter, setGateResult, setCurrentStep } = useStore();
  const [loading, setLoading] = useState(false);

  const handleGate = async () => {
    if (!charter) return;
    setLoading(true);
    try {
      const result = await checkGate(charter.charter_id);
      setGateResult(result);
      setCurrentStep(5);
      router.push("/gate");
    } finally {
      setLoading(false);
    }
  };

  if (!charter) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>No charter generated yet. Complete the arbitration first.</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.eyebrow}>Step 4 of 5 — Charter</div>
        <h1 className={styles.title}>Bias Risk Charter</h1>
        <p className={styles.subtitle}>{charter.charter_id}</p>
      </div>

      <CharterViewer charter={charter} />

      <div className={styles.actions}>
        <button
          onClick={handleGate}
          disabled={loading}
          className={`${styles.btn} ${loading ? styles.btnDisabled : ""}`}
        >
          {loading ? "Checking gate…" : "Check Pipeline Gate →"}
        </button>
      </div>
    </div>
  );
}
