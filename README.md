# AlertLens — Banking Transaction & Fraud Alert Explanation Engine

Full-stack banking risk triage and explainability console built with **FastAPI**, **React**, **Pydantic JSON Schema validation**, and **deterministic guardrail verification**.

## Architecture & Guardrails
- **Deterministic Risk Scoring (`backend/app/rules.py`)**: Evaluates spend spikes against customer 30-day baseline, 10-minute transaction velocity bursts, geo-location mismatches against home city, and odd-hour high-value transfers (`00:00–04:59 IST`).
- **Zero-Trust PII Redaction Gate**: Masks raw account numbers (`XXXX-XXXX-4821`), card sequences, and PAN identifiers prior to generating customer SMS/app notifications or L2 analyst triage notes.
- **Schema & Grounding Verification (`backend/app/explainer.py`)**: Enforces strict Pydantic output contracts and verifies that every rendered explanation is grounded in exact transaction figures without PII leakage.
- **Client-Side Deterministic Fallback (`frontend/src/engine.js`)**: Mirrors the backend rule engine in-browser so interactive demos work seamlessly even when deployed as a static frontend.

## Local Quickstart
```bash
# Backend
cd backend
pip install -r requirements.txt
pytest
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```
