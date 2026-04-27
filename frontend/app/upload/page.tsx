"use client"
import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { useJusticiaStore } from "@/lib/store"

export default function UploadPage() {
  const router = useRouter()
  const { setCharter } = useJusticiaStore()
  const fileRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sensitiveColumns, setSensitiveColumns] = useState<string[]>([])
  const [labelColumn, setLabelColumn] = useState("")
  const [domain, setDomain] = useState("healthcare")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Parse CSV headers client-side on file select
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const firstLine = (ev.target?.result as string).split("\n")[0]
      const cols = firstLine.split(",").map(c => c.trim().replace(/"/g, ""))
      setHeaders(cols)
    }
    reader.readAsText(f)
  }

  const toggleSensitive = (col: string) => {
    setSensitiveColumns(prev =>
      prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]
    )
  }

  const handleScan = async () => {
    if (!file || sensitiveColumns.length === 0 || !labelColumn) {
      setError("Select a file, at least one sensitive column, and the label column.")
      return
    }
    setLoading(true)
    setError("")

    const formData = new FormData()
    formData.append("file", file)
    formData.append("sensitive_columns", JSON.stringify(sensitiveColumns))
    formData.append("label_column", labelColumn)
    formData.append("domain", domain)

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/dataset/scan`,
        { method: "POST", body: formData }
      )
      if (!res.ok) throw new Error(await res.text())
      const charter = await res.json()
      setCharter(charter)
      router.push("/charter")
    } catch (e: any) {
      setError(e.message || "Scan failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "80px 24px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>

        {/* Header */}
        <p style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
          ENTRY POINT B — RETROSPECTIVE SCAN
        </p>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 40, color: "var(--text)", marginBottom: 8, fontWeight: 400 }}>
          Already have a dataset?
        </h1>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)", marginBottom: 48, fontSize: 16 }}>
          Upload a CSV. Justicia scans for demographic underrepresentation, missing data bias, outcome disparity, and proxy features — then generates the same Bias Risk Charter.
        </p>

        {/* File Drop Zone */}
        <div
          onClick={() => fileRef.current?.click()}
          style={{
            border: `2px dashed ${file ? "var(--teal)" : "var(--border)"}`,
            borderRadius: 12,
            padding: "48px 32px",
            textAlign: "center",
            cursor: "pointer",
            marginBottom: 32,
            transition: "border-color 0.2s",
            background: file ? "rgba(46,196,182,0.04)" : "transparent"
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: file ? "var(--teal)" : "var(--muted)" }}>
            {file ? `✓ ${file.name}` : "Click to upload CSV"}
          </p>
          {!file && (
            <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
              .csv files only
            </p>
          )}
        </div>

        {/* Column Selection — only shown after file parsed */}
        {headers.length > 0 && (
          <>
            {/* Domain */}
            <div style={{ marginBottom: 32 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 12 }}>
                DOMAIN
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["healthcare", "hiring", "lending", "criminal_justice", "education"].map(d => (
                  <button
                    key={d}
                    onClick={() => setDomain(d)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${domain === d ? "var(--teal)" : "var(--border)"}`,
                      background: domain === d ? "rgba(46,196,182,0.1)" : "transparent",
                      color: domain === d ? "var(--teal)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {d.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {/* Sensitive columns */}
            <div style={{ marginBottom: 32 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 4 }}>
                SENSITIVE ATTRIBUTES
              </label>
              <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
                Select all columns representing demographic groups
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {headers.map(col => (
                  <button
                    key={col}
                    onClick={() => toggleSensitive(col)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${sensitiveColumns.includes(col) ? "var(--amber)" : "var(--border)"}`,
                      background: sensitiveColumns.includes(col) ? "rgba(255,159,28,0.1)" : "transparent",
                      color: sensitiveColumns.includes(col) ? "var(--amber)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {/* Label column */}
            <div style={{ marginBottom: 48 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 4 }}>
                OUTCOME / LABEL COLUMN
              </label>
              <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
                The column your model would predict
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {headers.map(col => (
                  <button
                    key={col}
                    onClick={() => setLabelColumn(col)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${labelColumn === col ? "var(--teal)" : "var(--border)"}`,
                      background: labelColumn === col ? "rgba(46,196,182,0.1)" : "transparent",
                      color: labelColumn === col ? "var(--teal)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Error */}
        {error && (
          <p style={{ fontFamily: "var(--font-body)", color: "var(--red)", fontSize: 14, marginBottom: 16 }}>
            {error}
          </p>
        )}

        {/* Submit */}
        <button
          onClick={handleScan}
          disabled={loading || !file}
          style={{
            width: "100%",
            padding: "16px",
            borderRadius: 12,
            background: loading || !file ? "var(--border)" : "var(--text)",
            color: "var(--bg)",
            fontFamily: "var(--font-body)",
            fontWeight: 600,
            fontSize: 15,
            border: "none",
            cursor: loading || !file ? "not-allowed" : "pointer",
            transition: "background 0.2s"
          }}
        >
          {loading ? "Scanning..." : "Run Bias Scan →"}
        </button>

        <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", textAlign: "center", marginTop: 16 }}>
          Generates the same Bias Risk Charter as the pre-design audit.
        </p>
      </div>
    </main>
  )
}
