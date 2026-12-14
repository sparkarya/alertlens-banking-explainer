from pydantic import BaseModel, Field
from typing import List, Literal


class TransactionRequest(BaseModel):
    transaction_id: str = Field(..., example="TXN-984321")
    amount: float = Field(..., gt=0, example=85000.0)
    baseline_30d_avg: float = Field(..., ge=0, example=12000.0)
    txns_last_10m: int = Field(..., ge=1, example=4)
    txn_city: str = Field(..., example="Mumbai")
    home_city: str = Field(..., example="Ranchi")
    hour_ist: int = Field(..., ge=0, le=23, example=2)
    account_number: str = Field(..., example="1234-5678-4821")
    card_number: str | None = Field(default=None, example="4532-1100-8899-3310")
    pan_id: str | None = Field(default=None, example="ABCDE1234F")


class RiskEvaluation(BaseModel):
    risk_score: int = Field(..., ge=0, le=100)
    risk_level: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    triggered_rules: List[str]


class AlertExplanationResponse(BaseModel):
    transaction_id: str
    masked_account: str
    risk: RiskEvaluation
    customer_sms: str
    l2_analyst_note: str
    grounding_verified: bool
  
