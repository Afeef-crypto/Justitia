"use client"
import { useState } from "react"
import { useStore } from "@/lib/store"

export default function GeographyFetchPanel() {
  const { fetchedGroups, setFetchedGroups, auditData } = useStore()
  const [geography, setGeography] = useState("")
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState("")
  const [grounded, setGrounded] = useState(false)

  const handleFetch = async () => {
    if (!geography.trim()) return
    setLoading(true)
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/data/fetch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: auditData?.domain || "healthcare",
          geography,
          use_case: auditData?.use_case || "AI system"
        })
      })
      const data = await res.json()
      setFetchedGroups(data.groups)
      setSummary(data.raw_summary)
      setGrounded(data.grounded)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      border: "1px solid var(--border)",
      borderRadius: 12,
      padding: "20px 24px",
      marginBottom: 24,
      background: "var(--surface)"
    }}>
      <p style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", marginBottom: 4, letterSpacing: "0.08em" }}>
        OPTIONAL — GROUND IN REAL DATA
      </p>
      <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--text)", marginBottom: 16 }}>
        Enter a geography to fetch real census/WHO demographic baselines for the simulation.
      </p>

      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={geography}
          onChange={e => setGeography(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleFetch()}
          placeholder="e.g. rural India, Hyderabad, Kenya"
          style={{
            flex: 1,
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 14px",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            color: "var(--text)",
            outline: "none"
          }}
        />
        <button
          onClick={handleFetch}
          disabled={loading || !geography.trim()}
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            background: loading || !geography.trim() ? "var(--border)" : "var(--teal)",
            border: "none",
            cursor: loading || !geography.trim() ? "not-allowed" : "pointer",
            color: "var(--bg)",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: "nowrap"
          }}
        >
          {loading ? "Fetching..." : "Fetch Data"}
        </button>
      </div>

      {fetchedGroups && fetchedGroups.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{
              fontFamily: "var(--font-mono)", fontSize: 10,
              color: grounded ? "var(--teal)" : "var(--amber)",
              background: grounded ? "var(--teal-bg)" : "var(--amber-bg)",
              padding: "2px 8px", borderRadius: 4
            }}>
              {grounded ? "LIVE DATA" : "ESTIMATED"}
            </span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--muted)" }}>
              {fetchedGroups.length} groups · will replace hardcoded baselines
            </span>
          </div>
          {summary && (
            <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
              {summary}
            </p>
          )}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {fetchedGroups.map(g => (
              <span key={g.group} style={{
                fontFamily: "var(--font-mono)", fontSize: 11,
                color: "var(--text)",
                border: "1px solid var(--border)",
                borderRadius: 4, padding: "3px 8px"
              }}>
                {g.group.replace(/_/g, " ")} {Math.round(g.population_share * 100)}%
              </span>
            ))}
          </div>
          <button
            onClick={() => { setFetchedGroups(null); setSummary("") }}
            style={{
              marginTop: 10, background: "none", border: "none",
              fontFamily: "var(--font-body)", fontSize: 12,
              color: "var(--muted)", cursor: "pointer", padding: 0
            }}
          >
            Clear — revert to hardcoded baselines
          </button>
        </div>
      )}
    </div>
  )
}
