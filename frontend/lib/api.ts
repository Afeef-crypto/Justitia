const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8003";

export async function submitAudit(data: unknown) {
  const res = await fetch(`${BASE}/audit/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function runSimulation(data: unknown) {
  const res = await fetch(`${BASE}/simulation/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function runArbitration(data: unknown) {
  const res = await fetch(`${BASE}/arbitration/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function generateCharter(data: unknown) {
  const res = await fetch(`${BASE}/charter/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function checkGate(charterID: string, mitigationsApplied = false) {
  const res = await fetch(`${BASE}/gate/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      charter_id: charterID,
      risk_threshold: 0.6,
      mitigations_applied: mitigationsApplied,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export function getPdfUrl(charterId: string) {
  return `${BASE}/charter/${charterId}/pdf`;
}

export async function fetchDomainData(domain: string, geography: string, use_case: string) {
  const res = await fetch(`${BASE}/data/fetch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domain, geography, use_case })
  })
  return res.json()
}

export async function scanDataset(formData: FormData) {
  const res = await fetch(`${BASE}/dataset/scan`, {
    method: "POST",
    body: formData   // no Content-Type header — browser sets multipart boundary
  })
  return res.json()
}
