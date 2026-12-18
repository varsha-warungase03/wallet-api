# Wallet API and Dashboard

A small wallet application with a FastAPI and SQLite backend and a React, Vite, Tailwind, Axios dashboard.

## Backend

From `backend/`, create an environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Start the API:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8080
```

SQLite creates `backend/wallet.db` on first startup. Override its location with `WALLET_DB_PATH` if needed. Interactive API docs are at <http://127.0.0.1:8080/docs>.

Endpoints:

- `POST /accounts` creates a wallet and returns `account_id` and `balance_paise` (201).
- `GET /accounts` lists account IDs and paise balances for dashboard discovery.
- `POST /accounts/{account_id}/deposit` accepts `{"amount_paise": 1000}` and returns the updated balance.
- `POST /transfers` accepts `source_account_id`, `destination_account_id`, and `amount_paise`.
- `GET /accounts/{account_id}/balance` returns the account ID and current paise balance.
- `GET /transactions` returns recent deposit and transfer records for the dashboard.

Invalid amounts return 422, missing accounts return 404, insufficient funds return 409, and same-account transfers return 400. Transfers use `BEGIN IMMEDIATE` and a single SQLite transaction to debit, credit, and record the transfer together. A database constraint also prevents negative balances.

Run tests from `backend/`:

```powershell
python -m pytest -q
```

## Frontend

From `frontend/`:

```powershell
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The Axios client defaults to `http://127.0.0.1:8000`. To use another API origin, set `VITE_API_URL` before starting Vite. FastAPI CORS allows local Vite origins on ports 5173 and 5174; Vite may choose 5174 if 5173 is occupied.

The dashboard uses the account and transaction API responses directly. Rupee input accepts up to two decimal places and converts to integer paise before sending the request.

