# Wallet API and Dashboard

A small wallet application with a FastAPI and SQLite backend and a React, Vite, Tailwind, Axios dashboard.

## Backend setup

From the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Start the API locally:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8080
```

Interactive API docs are at <http://127.0.0.1:8080/docs>.

## API endpoints

- `POST /accounts` creates a wallet and returns `account_id` and `balance_paise` (201).
- `GET /accounts` lists account IDs and paise balances for dashboard discovery.
- `POST /accounts/{account_id}/deposit` accepts `{"amount_paise": 1000}` and returns the updated balance.
- `POST /transfers` accepts `source_account_id`, `destination_account_id`, and `amount_paise`.
- `GET /accounts/{account_id}/balance` returns the account ID and current paise balance.
- `GET /transactions` returns recent deposit and transfer records for the dashboard.

Invalid amounts return 422, missing accounts return 404, insufficient funds return 409, and same-account transfers return 400. Transfers use a SQLite transaction to debit, credit, and record the transfer atomically. A database constraint also prevents negative balances.

## Tests

Run the backend tests from `backend/`:

```powershell
python -m pytest -q
```

## Frontend

From the repository root, open another terminal and run:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The Axios client defaults to `http://127.0.0.1:8080`. Set `VITE_API_URL` to use a different API origin. FastAPI CORS allows local Vite ports 5173 and 5174 by default. For a deployed frontend, set the backend environment variable `CORS_ORIGINS` to its exact origin (for example, `https://your-frontend.onrender.com`). Multiple origins can be comma-separated.

## Deploy the API to Render

Create a **Web Service** connected to this repository and use these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

Render supplies `PORT` for the web service. If deploying the frontend separately, set `CORS_ORIGINS` in the Render service environment to the frontend's exact public URL. Do not include a trailing slash unless it is part of the origin; use the scheme and host, such as `https://your-frontend.onrender.com`.

### SQLite persistence warning

By default, SQLite stores data at `backend/wallet.db` (relative to this source tree). `WALLET_DB_PATH` can change the file path, but a different path alone does not make the data persistent. Render's service filesystem is ephemeral by default, so SQLite account and transaction data can be lost on redeploy, restart, or instance spin-down. A Render persistent disk requires a paid web service; a managed database would require migrating this app from SQLite. Neither paid storage nor a database migration is configured here. Do not use this SQLite setup for wallets whose data must survive Render restarts.
