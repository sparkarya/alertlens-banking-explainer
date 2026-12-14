import re
from .schemas import TransactionRequest, TriggeredRule


def mask_account(account_number: str) -> str:
    digits = re.sub(r"\D", "", str(account_number))
    last4 = digits[-4:].rjust(4, "X") if digits else "XXXX"
    return f"XXXX-XXXX-{last4}"


def redact_pii(text: str, raw_account: str) -> str:
    masked = mask_account(raw_account)
    if raw_account:
        text = text.replace(str(raw_account), masked)
    text = re.sub(r"\b(?:\d{4}[-\s]?){2,3}(\d{4})\b", r"XXXX-XXXX-\1", text)
    text = re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b", "[REDACTED-PAN]", text)
    return text


def evaluate_risk(alert: TransactionRequest) -> tuple[int, str, list[TriggeredRule]]:
    score = 10
    rules: list[TriggeredRule] = []
    amt = float(alert.amount_inr)
    avg = max(1.0, float(alert.avg_monthly_txn_inr))
    ratio = amt / avg

    if ratio >= 4:
        score += 35
        rules.append(
            TriggeredRule(
                code="AMT_SPIKE_4X",
                severity="HIGH",
                points=35,
                detail=f"Amount ₹{amt:,.0f} is {ratio:.1f}x customer baseline (₹{avg:,.0f}).",
            )
        )
    elif ratio >= 2:
        score += 18
        rules.append(
            TriggeredRule(
                code="AMT_ELEVATED_2X",
                severity="MEDIUM",
                points=18,
                detail=f"Amount ₹{amt:,.0f} is {ratio:.1f}x normal spend.",
            )
        )

    if alert.txns_last_10m >= 4:
        score += 30
        rules.append(
            TriggeredRule(
                code="VELOCITY_BURST",
                severity="HIGH",
                points=30,
                detail=f"{alert.txns_last_10m} rapid {alert.channel} attempts detected within 10 minutes.",
            )
        )

    if alert.location.strip().lower() != alert.home_city.strip().lower():
        score += 22
        rules.append(
            TriggeredRule(
                code="GEO_MISMATCH",
                severity="MEDIUM",
                points=22,
                detail=f"Initiated from {alert.location}, differing from home city ({alert.home_city}).",
            )
        )

    if 0 <= alert.hour_ist <= 4 and amt >= 15000:
        score += 15
        rules.append(
            TriggeredRule(
                code="ODD_HOUR_HIGH_VALUE",
                severity="MEDIUM",
                points=15,
                detail=f"High-value transfer executed at {alert.hour_ist:02d}:00 IST.",
            )
        )

    if not rules:
        rules.append(
            TriggeredRule(
                code="BASELINE_MATCH",
                severity="LOW",
                points=0,
                detail="Amount, velocity, and location align with historical customer baseline.",
            )
        )

    score = min(100, score)
    decision = "TEMP_BLOCK" if score >= 70 else "STEP_UP_OTP" if score >= 40 else "APPROVE"
    return score, decision, rules
    
