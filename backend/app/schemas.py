from pydantic import BaseModel, Field
from typing import List, Literal


class TransactionRequest(BaseModel):
    alert_id: str = Field(..., example="ALT-9041")
    customer_name: str = Field(..., example="Rohan Sharma")
    account_number: str = Field(..., example="309812749182")
    channel: str = Field(..., example="UPI")
    amount_inr: float = Field(..., gt=0, example=48500)
    avg_monthly_txn_inr: float = Field(..., ge=0, example=4200)
    merchant: str = Field(..., example="ElectroMart Digital")
    location: str = Field(..., example="Mumbai")
    home_city: str = Field(..., example="Bhubaneswar")
    txns_last_10m: int = Field(..., ge=1, example=5)
    hour_ist: int = Field(..., ge=0, le=23, example=2)


class TriggeredRule(BaseModel):
    code: str
    severity: Literal["LOW", "MEDIUM", "HIGH"]
    points: int
    detail: str


class AlertExplanationResponse(BaseModel):
    alert_id: str
    masked_account: str
    risk_score: int = Field(..., ge=0, le=100)
    decision: Literal["APPROVE", "STEP_UP_OTP", "TEMP_BLOCK"]
    triggered_rules: List[TriggeredRule]
    customer_message: str
    analyst_summary: str
    recommended_actions: List[str]
    schema_verified: bool
    pii_redacted: bool
    
