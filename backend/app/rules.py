import re
from .schemas import TransactionRequest, RiskEvaluation


def mask_pii(text: str) -> str:
    """Masks raw account/card numbers to XXXX-XXXX-last4 and redacts PAN."""
    # Mask 12-16 digit hyphenated or continuous numbers keeping last 4 digits
    text = re.sub(
        r"\b(?:\d{4}[-\s]?){2,3}(\d{4})\b",
        r"XXXX-XXXX-\1",
        text,
    )
    # Mask Indian PAN format (5 letters, 4 digits, 1 letter)
    text = re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b", "[REDACTED-PAN]", text)
    return text


def evaluate_risk(txn: TransactionRequest) -> RiskEvaluation:
    score = 0
    triggered: list[str] = []

    # 1. Spend spike against 30-day baseline (>= 3x baseline)
    if txn.baseline_30d_avg > 0 and txn.amount >= 3 * txn.baseline_30d_avg:
        score += 35
        triggered.append("SPEND_SPIKE_3X_BASELINE")
    elif txn.baseline_30d_avg == 0 and txn.amount >= 25000:
        score += 30
        triggered.append("HIGH_VALUE_NO_BASELINE")

    # 2. 10-minute transaction velocity burst (>= 3 txns in 10 mins)
    if txn.txns_last_10m >= 3:
        score += 25
        triggered.append("VELOCITY_BURST_10M")

    # 3. Geo-location mismatch against home city
    if txn.txn_city.strip().lower() != txn.home_city.strip().lower():
        score += 20
        triggered.append("GEO_MISMATCH")

    # 4. Odd-hour high-value transfer (00:00–04:59 IST and >= 20,000)
    if 0 <= txn.hour_ist <= 4 and txn.amount >= 20000:
        score += 25
        triggered.append("ODD_HOUR_HIGH_VALUE")

    score = min(score, 100)

    if score >= 75:
        level = "CRITICAL"
    elif score >= 50:
        level = "HIGH"
    elif score >= 25:
        level = "MEDIUM"
    else:
        level = "LOW"

    return RiskEvaluation(
        risk_score=score,
        risk_level=level,
        triggered_rules=triggered,
    )
  
