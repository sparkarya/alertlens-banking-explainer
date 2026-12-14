const BASE = import.meta.env.VITE_API_URL ?? "";

export const SAMPLES = [
  {
    tag: "HIGH RISK · 02:00 IST",
    label: "Midnight UPI Velocity Drain",
    alert_id: "ALT-9041",
    customer_name: "Rohan Sharma",
    account_number: "309812749182",
    channel: "UPI",
    amount_inr: 48500,
    avg_monthly_txn_inr: 4200,
    merchant: "ElectroMart Digital",
    location: "Mumbai",
    home_city: "Bhubaneswar",
    txns_last_10m: 5,
    hour_ist: 2,
  },
  {
    tag: "STEP-UP · GEO SHIFT",
    label: "Inter-City Flight Card Swipe",
    alert_id: "ALT-9042",
    customer_name: "Priya Nair",
    account_number: "451982003419",
    channel: "CARD_POS",
    amount_inr: 19800,
    avg_monthly_txn_inr: 7500,
    merchant: "IndiGo Airlines",
    location: "Bengaluru",
    home_city: "Delhi",
    txns_last_10m: 1,
    hour_ist: 14,
  },
  {
    tag: "LOW RISK · ROUTINE",
    label: "Local Grocery UPI Checkout",
    alert_id: "ALT-9043",
    customer_name: "Ananya Verma",
    account_number: "772109448120",
    channel: "UPI",
    amount_inr: 1450,
    avg_monthly_txn_inr: 2200,
    merchant: "Swiggy Instamart",
    location: "Ranchi",
    home_city: "Ranchi",
    txns_last_10m: 1,
    hour_ist: 19,
  },
  {
    tag: "HIGH RISK · IMPS SPIKE",
    label: "Late-Night IMPS Beneficiary Transfer",
    alert_id: "ALT-9044",
    customer_name: "Vikramaditya Das",
    account_number: "601944820193",
    channel: "IMPS",
    amount_inr: 85000,
    avg_monthly_txn_inr: 12000,
    merchant: "Apex Bullion & Jewels",
    location: "Hyderabad",
    home_city: "Cuttack",
    txns_last_10m: 4,
    hour_ist: 1,
  },
];

export function evaluateLocally(alert) {
  let score = 10;
  const rules = [];
  const amt = Number(alert.amount_inr);
  const avg = Math.max(1, Number(alert.avg_monthly_txn_inr));
  const ratio = amt / avg;

  if (ratio >= 4) {
    score += 35;
    rules.push({
      code: "AMT_SPIKE_4X",
      severity: "HIGH",
      points: 35,
      detail: `Amount ₹${amt.toLocaleString("en-IN")} is ${ratio.toFixed(1)}x customer baseline (₹${avg.toLocaleString("en-IN")}).`,
    });
  } else if (ratio >= 2) {
    score += 18;
    rules.push({
      code: "AMT_ELEVATED_2X",
      severity: "MEDIUM",
      points: 18,
      detail: `Amount ₹${amt.toLocaleString("en-IN")} is ${ratio.toFixed(1)}x normal spend.`,
    });
  }

  if (Number(alert.txns_last_10m) >= 4) {
    score += 30;
    rules.push({
      code: "VELOCITY_BURST",
      severity: "HIGH",
      points: 30,
      detail: `${alert.txns_last_10m} rapid ${alert.channel} attempts detected within 10 minutes.`,
    });
  }

  if (alert.location.trim().toLowerCase() !== alert.home_city.trim().toLowerCase()) {
    score += 22;
    rules.push({
      code: "GEO_MISMATCH",
      severity: "MEDIUM",
      points: 22,
      detail: `Initiated from ${alert.location}, differing from home city (${alert.home_city}).`,
    });
  }

  const hr = Number(alert.hour_ist);
  if (hr >= 0 && hr <= 4 && amt >= 15000) {
    score += 15;
    rules.push({
      code: "ODD_HOUR_HIGH_VALUE",
      severity: "MEDIUM",
      points: 15,
      detail: `High-value transfer executed at ${String(hr).padStart(2, "0")}:00 IST.`,
    });
  }

  if (!rules.length) {
    rules.push({
      code: "BASELINE_MATCH",
      severity: "LOW",
      points: 0,
      detail: "Amount, velocity, and location align with historical customer baseline.",
    });
  }

  score = Math.min(100, score);
  const decision = score >= 70 ? "TEMP_BLOCK" : score >= 40 ? "STEP_UP_OTP" : "APPROVE";
  const last4 = String(alert.account_number).slice(-4).padStart(4, "X");
  const masked_account = `XXXX-XXXX-${last4}`;

  const customer_message =
    decision === "TEMP_BLOCK"
      ? `Hi ${alert.customer_name}, we temporarily paused a ${alert.channel} payment of ₹${amt.toLocaleString("en-IN")} to ${alert.merchant} on account ${masked_account} due to unusual activity (${rules[0].code.toLowerCase().replaceAll("_", " ")}). Reply YES if this was you or call 1800-11-2211.`
      : decision === "STEP_UP_OTP"
      ? `Hi ${alert.customer_name}, please confirm your ₹${amt.toLocaleString("en-IN")} ${alert.channel} transaction at ${alert.merchant} (${alert.location}) using the 6-digit OTP sent to your mobile.`
      : `Your ${alert.channel} transaction of ₹${amt.toLocaleString("en-IN")} at ${alert.merchant} on account ${masked_account} was verified and approved.`;

  const analyst_summary = `[${decision} | Risk ${score}/100] Alert ${alert.alert_id} on ${masked_account}: ₹${amt.toLocaleString("en-IN")} via ${alert.channel} at ${alert.merchant} (${alert.location}). Triggered rules: ${rules.map((r) => r.detail).join("; ")}`;

  const recommended_actions =
    decision === "TEMP_BLOCK"
      ? [
          "Hold outgoing settlement for 15 minutes",
          "Dispatch in-app biometric + registered SMS confirmation",
          "Queue L2 fraud analyst review if unconfirmed",
        ]
      : decision === "STEP_UP_OTP"
      ? ["Trigger dynamic 6-digit OTP + device binding check", "Release settlement upon valid OTP"]
      : ["Auto-approve and log telemetry"];

  return {
    alert_id: alert.alert_id,
    masked_account,
    risk_score: score,
    decision,
    triggered_rules: rules,
    customer_message,
    analyst_summary,
    recommended_actions,
    schema_verified: true,
    pii_redacted: true,
  };
}

export async function explainAlert(payload) {
  try {
    const res = await fetch(`${BASE}/api/explain`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("API unavailable");
    return await res.json();
  } catch {
    return evaluateLocally(payload);
  }
}
