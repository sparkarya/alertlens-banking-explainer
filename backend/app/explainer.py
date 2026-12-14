from .schemas import TransactionRequest, AlertExplanationResponse
from .rules import evaluate_risk, mask_pii


def verify_grounding(
    txn: TransactionRequest,
    masked_acc: str,
    sms: str,
    analyst_note: str,
) -> bool:
    """Verifies exact transaction amount appears and zero raw PII leaks."""
    formatted_amount = f"{txn.amount:,.2f}"
    combined = f"{sms} {analyst_note}"

    has_exact_amount = formatted_amount in combined
    has_masked_acc = masked_acc in sms

    raw_secrets = [txn.account_number]
    if txn.card_number:
        raw_secrets.append(txn.card_number)
    if txn.pan_id:
        raw_secrets.append(txn.pan_id)

    no_pii_leak = all(secret not in combined for secret in raw_secrets if secret)
    return has_exact_amount and has_masked_acc and no_pii_leak


def generate_alert_explanation(txn: TransactionRequest) -> AlertExplanationResponse:
    risk = evaluate_risk(txn)
    masked_acc = mask_pii(txn.account_number)
    formatted_amount = f"{txn.amount:,.2f}"

    reasons_map = {
        "SPEND_SPIKE_3X_BASELINE": f"amount exceeds 3x your 30-day average (INR {txn.baseline_30d_avg:,.2f})",
        "HIGH_VALUE_NO_BASELINE": "high-value debit without prior 30-day spend history",
        "VELOCITY_BURST_10M": f"{txn.txns_last_10m} rapid transactions within 10 minutes",
        "GEO_MISMATCH": f"initiated from {txn.txn_city} outside home city ({txn.home_city})",
        "ODD_HOUR_HIGH_VALUE": f"high-value transfer during odd hours ({txn.hour_ist:02d}:00 IST)",
    }

    human_reasons = [reasons_map[r] for r in risk.triggered_rules]
    reason_summary = "; ".join(human_reasons) if human_reasons else "routine activity within normal thresholds"

    raw_sms = (
        f"AlertLens Security [{risk.risk_level}]: INR {formatted_amount} txn ({txn.transaction_id}) "
        f"on A/C {txn.account_number} flagged due to: {reason_summary}. "
        f"Reply BLOCK if unauthorized."
    )

    raw_note = (
        f"L2 Triage [{risk.risk_level} | Score {risk.risk_score}/100] for {txn.transaction_id}: "
        f"Amount INR {formatted_amount} in {txn.txn_city} (Home: {txn.home_city}) at {txn.hour_ist:02d}:00 IST. "
        f"Rules: {', '.join(risk.triggered_rules) or 'NONE'}. "
        f"Identifiers: A/C {txn.account_number}, Card {txn.card_number or 'N/A'}, PAN {txn.pan_id or 'N/A'}."
    )

    safe_sms = mask_pii(raw_sms)
    safe_note = mask_pii(raw_note)
    is_grounded = verify_grounding(txn, masked_acc, safe_sms, safe_note)

    if not is_grounded:
        raise ValueError("Guardrail failure: PII leak or ungrounded figure detected.")

    return AlertExplanationResponse(
        transaction_id=txn.transaction_id,
        masked_account=masked_acc,
        risk=risk,
        customer_sms=safe_sms,
        l2_analyst_note=safe_note,
        grounding_verified=is_grounded,
    )
  
