from .schemas import TransactionRequest, AlertExplanationResponse
from .rules import evaluate_risk, mask_account, redact_pii


def generate_alert_explanation(alert: TransactionRequest) -> AlertExplanationResponse:
    score, decision, rules = evaluate_risk(alert)
    masked_acc = mask_account(alert.account_number)
    amt_str = f"₹{alert.amount_inr:,.0f}"

    if decision == "TEMP_BLOCK":
        reason_slug = rules[0].code.lower().replace("_", " ")
        raw_customer_msg = (
            f"Hi {alert.customer_name}, we temporarily paused a {alert.channel} payment of {amt_str} "
            f"to {alert.merchant} on account {alert.account_number} due to unusual activity ({reason_slug}). "
            f"Reply YES if this was you or call 1800-11-2211."
        )
        actions = [
            "Hold outgoing settlement for 15 minutes",
            "Dispatch in-app biometric + registered SMS confirmation",
            "Queue L2 fraud analyst review if unconfirmed",
        ]
    elif decision == "STEP_UP_OTP":
        raw_customer_msg = (
            f"Hi {alert.customer_name}, please confirm your {amt_str} {alert.channel} transaction "
            f"at {alert.merchant} ({alert.location}) using the 6-digit OTP sent to your mobile."
        )
        actions = [
            "Trigger dynamic 6-digit OTP + device binding check",
            "Release settlement upon valid OTP",
        ]
    else:
        raw_customer_msg = (
            f"Your {alert.channel} transaction of {amt_str} at {alert.merchant} "
            f"on account {alert.account_number} was verified and approved."
        )
        actions = ["Auto-approve and log telemetry"]

    raw_analyst_summary = (
        f"[{decision} | Risk {score}/100] Alert {alert.alert_id} on {alert.account_number}: "
        f"{amt_str} via {alert.channel} at {alert.merchant} ({alert.location}). "
        f"Triggered rules: {'; '.join(r.detail for r in rules)}"
    )

    safe_customer_msg = redact_pii(raw_customer_msg, alert.account_number)
    safe_analyst_summary = redact_pii(raw_analyst_summary, alert.account_number)

    no_pii_leak = (
        alert.account_number not in safe_customer_msg
        and alert.account_number not in safe_analyst_summary
    )
    if not no_pii_leak:
        raise ValueError("Guardrail failure: raw account number leaked.")

    return AlertExplanationResponse(
        alert_id=alert.alert_id,
        masked_account=masked_acc,
        risk_score=score,
        decision=decision,
        triggered_rules=rules,
        customer_message=safe_customer_msg,
        analyst_summary=safe_analyst_summary,
        recommended_actions=actions,
        schema_verified=True,
        pii_redacted=True,
    )
    
