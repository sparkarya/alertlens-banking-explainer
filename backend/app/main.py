from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from .schemas import TransactionRequest, AlertExplanationResponse
from .explainer import generate_alert_explanation

app = FastAPI(
    title="AlertLens — Banking Transaction & Fraud Alert Explanation Engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "alertlens-backend"}


@app.post("/api/explain", response_model=AlertExplanationResponse)
def explain_transaction(payload: TransactionRequest):
    try:
        return generate_alert_explanation(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
      
