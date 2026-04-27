"use client"
import { useState, useRef, useEffect } from "react"
import { useStore } from "@/lib/store"

interface Message {
  role: "user" | "assistant"
  content: string
}

const STEP_PROMPTS: Record<number, string> = {
  0: "User is on landing page choosing an entry point.",
  1: "User just completed the bias audit questionnaire.",
  2: "Simulation just finished — demographic underrepresentation numbers are visible.",
  3: "Three agents returned verdicts. Conflicts may be present.",
  4: "Bias Risk Charter was generated with risk score and mitigations.",
  5: "Pipeline gate returned PASS / BLOCK / CONDITIONAL decision.",
}

const SUGGESTED_QUESTIONS = [
  "Why did the Regulator agent say BLOCK?",
  "What does a risk score of 0.78 mean?",
  "What is demographic parity?",
  "Why is rural population underrepresented?",
  "What should I do with these mitigations?",
  "Why do the agents disagree?",
  "What happens after a CONDITIONAL decision?",
]

const OPENROUTER_MODEL = "nvidia/nemotron-3-super-120b-a12b:free"

export default function ExplainerSidebar() {
  const store = useStore()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    document.body.classList.toggle("sidebar-open", open)
    return () => document.body.classList.remove("sidebar-open")
  }, [open])

  // Auto-open after simulation
  useEffect(() => {
    if (store.simulationResult && messages.length === 0) {
      setOpen(true)
      setMessages([{ role: "assistant", content: "Simulation complete. The numbers show how your sampling plan would play out demographically. Want me to break down what they mean?" }])
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.simulationResult])

  // Auto-open on arbitration conflicts
  useEffect(() => {
    if ((store.arbitrationResult?.conflicts?.length ?? 0) > 0 && messages.length < 2) {
      setOpen(true)
      setMessages(prev => [...prev, { role: "assistant", content: "The agents disagreed. This matters — it means there's no clean answer here. Want me to explain the conflict?" }])
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.arbitrationResult])

  // Update sidebar when gate re-evaluates after mitigations
  useEffect(() => {
    if (!store.gateResult) return
    const decision = store.gateResult.decision
    const score = store.gateResult.risk_score.toFixed(2)
    if (decision === "PASS") {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `Mitigations applied — risk score is now ${score} and the gate is ${decision}. The dataset collection plan is cleared to proceed.`
      }])
    } else if (decision === "CONDITIONAL") {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `Re-evaluated: risk score ${score}, gate is CONDITIONAL. Some mitigations still required before data collection can proceed.`
      }])
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.gateResult?.decision, store.gateResult?.risk_score])

  const buildSystemPrompt = () => {
    const step = store.currentStep ?? 0
    const pipelineState = JSON.stringify({
      step: STEP_PROMPTS[step],
      audit: store.auditResult ? {
        domain: store.auditResult.domain,
        risk_patterns: store.auditResult.risk_patterns,
        flags: store.auditResult.initial_flags,
      } : null,
      simulation: store.simulationResult ? {
        underrepresented_groups: store.simulationResult.underrepresented_groups,
        proxy_risks: store.simulationResult.proxy_risks,
        representation_score: store.simulationResult.overall_representation_score,
      } : null,
      arbitration: store.arbitrationResult ? {
        verdicts: store.arbitrationResult.agent_results?.map((a: any) => ({
          agent: a.agent,
          verdict: a.verdict,
          reasoning: a.reasoning,
          flags: a.specific_flags,
        })),
        conflicts: store.arbitrationResult.conflicts,
        unresolved: store.arbitrationResult.unresolved_conflicts,
        tension: store.arbitrationResult.overall_tension_level,
      } : null,
      charter: store.charter ? {
        risk_score: store.charter.risk_score,
        gate_decision: store.charter.gate_decision,
        gate_reasoning: store.charter.gate_reasoning,
        at_risk_groups: store.charter.at_risk_groups,
        mitigations: store.charter.mitigations,
        unresolved_conflicts: store.charter.unresolved_conflicts,
      } : null,
      gate: store.gateResult ? {
        risk_score: store.gateResult.risk_score,
        decision: store.gateResult.decision,
        can_proceed: store.gateResult.can_proceed,
        blocking_reasons: store.gateResult.blocking_reasons,
        required_mitigations: store.gateResult.required_mitigations,
        note: "This is the CURRENT gate evaluation — may reflect mitigations applied after the charter was generated. Always use this over charter.gate_decision.",
      } : null,
    }, null, 2)

    return `You are Justitia, an AI assistant embedded in the Justitia bias prevention platform.

Your job: explain what happened in the bias audit pipeline to the user. Be specific to their actual data.

Current pipeline state:
${pipelineState}

Rules:
- 2-4 sentences unless the user asks to elaborate.
- Plain language. Define technical terms when you use them.
- Only reference data that exists in the pipeline state above. Never invent numbers.
- If asked something outside Justitia's pipeline, say: "I can only help with what's in this audit."
- Tone: direct, calm, expert. Not chatty.
- If pipeline state is null, tell them to run the audit first.

You can explain: what flags mean, why agents disagreed, what risk scores imply, what mitigations do, why groups are underrepresented, what demographic parity vs equalized odds means in plain terms, what BLOCK/CONDITIONAL/PASS means in practice.`
  }

  const sendMessage = async (overrideInput?: string) => {
    const text = (overrideInput ?? input).trim()
    if (!text || loading) return
    setInput("")
    const newMessages: Message[] = [...messages, { role: "user" as const, content: text }]
    setMessages(newMessages)
    setLoading(true)

    try {
      const openrouterKey = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY
      const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY
      if (!openrouterKey && !geminiKey) throw new Error("No API key set")

      let reply: string

      if (openrouterKey) {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { "Authorization": `Bearer ${openrouterKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: OPENROUTER_MODEL,
            messages: [
              { role: "system", content: buildSystemPrompt() },
              ...newMessages.map(m => ({ role: m.role, content: m.content }))
            ],
          })
        })
        const data = await res.json()
        reply = data.choices?.[0]?.message?.content ?? "Something went wrong."
      } else {
        const contents = newMessages.map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }]
        }))
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: buildSystemPrompt() }] },
              contents,
            })
          }
        )
        const data = await res.json()
        reply = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Something went wrong."
      }
      setMessages(prev => [...prev, { role: "assistant", content: reply }])
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "API error. Check your connection." }])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{
          position: "fixed",
          right: 0,
          top: "50%",
          transform: "translateY(-50%)",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRight: "none",
          borderRadius: "8px 0 0 8px",
          padding: "16px 8px",
          cursor: "pointer",
          zIndex: 100,
          writingMode: "vertical-rl",
          fontFamily: "var(--font-mono, monospace)",
          fontSize: 11,
          color: "var(--muted)",
          letterSpacing: "0.1em",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <span style={{ color: "var(--teal)" }}>⚖</span>
        JUSTITIA
      </button>
    )
  }

  return (
    <div style={{
      position: "fixed",
      right: 0,
      top: 0,
      height: "100vh",
      width: 340,
      background: "var(--surface)",
      borderLeft: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      zIndex: 100,
    }}>

      {/* Header */}
      <div style={{
        padding: "16px 20px",
        borderBottom: "1px solid var(--border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }}>
        <div>
          <p style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 11, color: "var(--teal)", marginBottom: 2 }}>
            ⚖ JUSTITIA
          </p>
          <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)" }}>
            Pipeline explainer
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 20 }}
        >
          ×
        </button>
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}>

        {messages.length === 0 && (
          <div>
            <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--text)", marginBottom: 16 }}>
              I explain what&apos;s happening in your audit. Ask me anything about the pipeline.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {SUGGESTED_QUESTIONS.map(q => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  style={{
                    textAlign: "left",
                    background: "transparent",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    fontSize: 12,
                    color: "var(--muted)",
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} style={{
            display: "flex",
            flexDirection: "column",
            alignItems: msg.role === "user" ? "flex-end" : "flex-start",
          }}>
            {msg.role === "assistant" && (
              <span style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 10, color: "var(--teal)", marginBottom: 4 }}>
                JUSTITIA
              </span>
            )}
            <div style={{
              maxWidth: "88%",
              padding: "10px 14px",
              borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "2px 12px 12px 12px",
              background: msg.role === "user" ? "var(--text)" : "var(--bg)",
              border: msg.role === "assistant" ? "1px solid var(--border)" : "none",
              color: msg.role === "user" ? "var(--bg)" : "var(--text)",
              fontFamily: "var(--font-body)",
              fontSize: 13,
              lineHeight: 1.6,
            }}>
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ alignSelf: "flex-start" }}>
            <span style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 10, color: "var(--teal)" }}>JUSTITIA</span>
            <div style={{
              marginTop: 4, padding: "10px 14px",
              background: "var(--bg)", border: "1px solid var(--border)",
              borderRadius: "2px 12px 12px 12px",
              fontFamily: "var(--font-mono, monospace)", fontSize: 12, color: "var(--muted)"
            }}>
              thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: "16px 20px",
        borderTop: "1px solid var(--border)",
        display: "flex",
        gap: 8,
        alignItems: "flex-end",
      }}>
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about the pipeline..."
          rows={2}
          style={{
            flex: 1,
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 12px",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            color: "var(--text)",
            resize: "none",
            outline: "none",
          }}
        />
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: loading || !input.trim() ? "var(--border)" : "var(--teal)",
            border: "none",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            color: "var(--bg)",
            fontFamily: "var(--font-mono, monospace)",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          →
        </button>
      </div>
    </div>
  )
}
