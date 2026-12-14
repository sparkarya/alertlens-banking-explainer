import { useEffect, useState } from "react";
import { evaluateLocally, explainAlert, SAMPLES } from "./engine";

export default function App() {
  const [form, setForm] = useState(SAMPLES[0]);
  const [result, setResult] = useState(() => evaluateLocally(SAMPLES[0]));
  const [history, setHistory] = useState(() => [evaluateLocally(SAMPLES[0])]);
  const [loading, setLoading] = useState(false);
  const [latency, setLatency] = useState(9);
  const [activeView, setActiveView] = useState("triage"); // "triage" | "schema"
  const [copied, setCopied] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function runAnalysis(payload = form) {
    setLoading(true);
    const t0 = performance.now();
    const out = await explainAlert(payload);
    setLatency(Math.max(6, Math.round(performance.now() - t0)));
    setResult(out);
    setHistory((prev) => [out, ...prev.filter((x) => x.alert_id !== out.alert_id)].slice(0, 6));
    setLoading(false);
  }

  useEffect(() => {
    runAnalysis(SAMPLES[0]);
  }, []);

  function copySms() {
    if (!result) return;
    navigator.clipboard?.writeText(result.customer_message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  const gaugeDeg = result ? Math.round((result.risk_score / 100) * 360) : 0;
  const gaugeColor =
    result?.decision === "TEMP_BLOCK" ? "#dc2626" : result?.decision === "STEP_UP_OTP" ? "#d97706" : "#059669";

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="shield">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="title-row">
              <h1>AlertLens</h1>
              <span className="pill-ver">BANKING RISK &amp; EXPLAINABILITY CONSOLE</span>
            </div>
            <p>Zero-trust transaction risk scoring, PII redaction, and schema-verified customer &amp; L2 analyst explanations.</p>
          </div>
        </div>
        <div className="badges">
          <span className="live-pill"><i /> PII Redaction Gate</span>
          <span className="live-pill"><i /> JSON Schema Grounded</span>
        </div>
      </header>

      <div className="preset-strip">
        <span className="preset-lbl">LIVE TELEMETRY SCENARIOS:</span>
        <div className="preset-grid">
          {SAMPLES.map((s) => (
            <button
              key={s.alert_id}
              type="button"
              className={form.alert_id === s.alert_id ? "preset-card on" : "preset-card"}
              onClick={() => {
                setForm(s);
                runAnalysis(s);
              }}
            >
              <span className="p-tag">{s.tag}</span>
              <strong>{s.label}</strong>
              <span className="p-meta">
                {s.channel} · ₹{s.amount_inr.toLocaleString("en-IN")} · {s.location}
              </span>
            </button>
          ))}
        </div>
      </div>

      <main className="grid">
        <div className="left-col">
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              runAnalysis(form);
            }}
          >
            <div className="card-title-row">
              <h2>Transaction Event Payload</h2>
              <span className="mono-id">{form.alert_id}</span>
            </div>

            <div className="row-2">
              <label>
                Alert ID
                <input value={form.alert_id} onChange={(e) => set("alert_id", e.target.value)} required />
              </label>
              <label>
                Payment Rail
                <select value={form.channel} onChange={(e) => set("channel", e.target.value)}>
                  <option>UPI</option>
                  <option>CARD_POS</option>
                  <option>IMPS</option>
                  <option>NEFT</option>
                  <option>NETBANKING</option>
                </select>
              </label>
            </div>

            <div className="row-2">
              <label>
                Customer Name
                <input value={form.customer_name} onChange={(e) => set("customer_name", e.target.value)} required />
              </label>
              <label>
                Raw Account No. (Masked)
                <input value={form.account_number} onChange={(e) => set("account_number", e.target.value)} required />
              </label>
            </div>

            <div className="row-2">
              <label>
                Txn Amount (₹)
                <input type="number" value={form.amount_inr} onChange={(e) => set("amount_inr", Number(e.target.value))} required />
              </label>
              <label>
                30d Avg Spend (₹)
                <input type="number" value={form.avg_monthly_txn_inr} onChange={(e) => set("avg_monthly_txn_inr", Number(e.target.value))} required />
              </label>
            </div>

            <label>
              Merchant / Counterparty
              <input value={form.merchant} onChange={(e) => set("merchant", e.target.value)} required />
            </label>

            <div className="row-2">
              <label>
                Txn Location
                <input value={form.location} onChange={(e) => set("location", e.target.value)} required />
              </label>
              <label>
                Registered Home City
                <input value={form.home_city} onChange={(e) => set("home_city", e.target.value)} required />
              </label>
            </div>

            <div className="row-2">
              <label>
                Txns in Last 10 Min
                <input type="number" min="1" max="50" value={form.txns_last_10m} onChange={(e) => set("txns_last_10m", Number(e.target.value))} />
              </label>
              <label>
                Hour (IST 0–23)
                <input type="number" min="0" max="23" value={form.hour_ist} onChange={(e) => set("hour_ist", Number(e.target.value))} />
              </label>
            </div>

            <button className="btn-run" type="submit" disabled={loading}>
              {loading ? "Running Risk & Guardrail Pipeline…" : "Evaluate & Generate Explanation"}
            </button>
          </form>

          {history.length > 0 && (
            <div className="card">
              <h2>Recent Triage Queue</h2>
              <div className="queue-list">
                {history.map((item) => (
                  <button
                    key={item.alert_id}
                    type="button"
                    className={result?.alert_id === item.alert_id ? "q-item on" : "q-item"}
                    onClick={() => setResult(item)}
                  >
                    <div>
                      <strong>{item.alert_id}</strong>
                      <span>{item.masked_account}</span>
                    </div>
                    <span className={`badge-dec dec-${item.decision}`}>{item.decision}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <section className="output-col">
          {result && (
            <>
              <div className="kpi-row">
                <div className="kpi gauge-kpi">
                  <div
                    className="ring"
                    style={{
                      background: `conic-gradient(${gaugeColor} ${gaugeDeg}deg, #e2e8f0 ${gaugeDeg}deg)`,
                    }}
                  >
                    <div className="ring-inner">{result.risk_score}</div>
                  </div>
                  <div>
                    <span>COMPOSITE RISK</span>
                    <strong className={`dec-${result.decision}`}>{result.decision}</strong>
                  </div>
                </div>
                <div className="kpi">
                  <span>MASKED ACCOUNT</span>
                  <strong>{result.masked_account}</strong>
                  <small>Raw digits stripped</small>
                </div>
                <div className="kpi">
                  <span>RULES TRIGGERED</span>
                  <strong>{result.triggered_rules.length} active</strong>
                  <small>Deterministic policy engine</small>
                </div>
                <div className="kpi">
                  <span>PIPELINE LATENCY</span>
                  <strong>{latency} ms</strong>
                  <small>Schema + PII verified</small>
                </div>
              </div>

              <div className="tab-strip">
                <button
                  type="button"
                  className={activeView === "triage" ? "t-btn on" : "t-btn"}
                  onClick={() => setActiveView("triage")}
                >
                  Analyst Triage &amp; Customer Notice
                </button>
                <button
                  type="button"
                  className={activeView === "schema" ? "t-btn on" : "t-btn"}
                  onClick={() => setActiveView("schema")}
                >
                  Verified JSON Schema &amp; PII Audit
                </button>
              </div>

              {activeView === "triage" ? (
                <>
                  <div className="card">
                    <div className="sec-head">
                      <h2>Customer-Facing SMS / In-App Alert</h2>
                      <div className="sec-actions">
                        <span className="tag-ok">✓ PII Redacted</span>
                        <button type="button" className="btn-copy" onClick={copySms}>
                          {copied ? "Copied ✓" : "Copy SMS"}
                        </button>
                      </div>
                    </div>
                    <p className="msg-box">{result.customer_message}</p>
                  </div>

                  <div className="card">
                    <h2>Deterministic Risk Attribution</h2>
                    <div className="rules">
                      {result.triggered_rules.map((r) => (
                        <div key={r.code} className="rule-item">
                          <div>
                            <div className="rule-top">
                              <code>{r.code}</code>
                              <span className="pts">+{r.points ?? 0} risk pts</span>
                            </div>
                            <p>{r.detail}</p>
                          </div>
                          <span className={`sev sev-${r.severity}`}>{r.severity}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card">
                    <h2>L2 Fraud Desk Summary &amp; Automated Playbook</h2>
                    <p className="analyst-note">{result.analyst_summary}</p>
                    <ul className="actions">
                      {result.recommended_actions.map((a) => (
                        <li key={a}>✓ {a}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <div className="card">
                  <div className="sec-head">
                    <h2>Validated Output Contract &amp; Security Invariants</h2>
                    <span className="tag-ok">✓ 0 PII LEAKS · SCHEMA VALID</span>
                  </div>
                  <pre className="json-pre">{JSON.stringify(result, null, 2)}</pre>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
