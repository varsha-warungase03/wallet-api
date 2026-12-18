import os
import sqlite3
import uuid
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DB_PATH = Path(os.getenv("WALLET_DB_PATH", Path(__file__).resolve().parent.parent / "wallet.db"))
LOCAL_CORS_ORIGINS = (
    "https://wallet-api-frontend.onrender.com",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
)
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", ",".join(LOCAL_CORS_ORIGINS)).split(",")
    if origin.strip()
]


def connect():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def database():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    with database() as conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("""CREATE TABLE IF NOT EXISTS accounts (
            account_id TEXT PRIMARY KEY, balance_paise INTEGER NOT NULL DEFAULT 0 CHECK(balance_paise >= 0)
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS transactions (
            transaction_id TEXT PRIMARY KEY, kind TEXT NOT NULL,
            source_account_id TEXT, destination_account_id TEXT,
            amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(source_account_id) REFERENCES accounts(account_id),
            FOREIGN KEY(destination_account_id) REFERENCES accounts(account_id)
        )""")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Wallet API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AmountRequest(BaseModel):
    amount_paise: int = Field(gt=0, strict=True, description="Positive amount in integer paise")


class TransferRequest(BaseModel):
    source_account_id: str = Field(min_length=1)
    destination_account_id: str = Field(min_length=1)
    amount_paise: int = Field(gt=0, strict=True)


@app.post("/accounts", status_code=201)
def create_account():
    account_id = str(uuid.uuid4())
    with database() as conn:
        conn.execute("INSERT INTO accounts (account_id) VALUES (?)", (account_id,))
    return {"account_id": account_id, "balance_paise": 0}


@app.get("/accounts")
def list_accounts():
    with database() as conn:
        rows = conn.execute("SELECT account_id, balance_paise FROM accounts ORDER BY rowid").fetchall()
    return [dict(row) for row in rows]


@app.post("/accounts/{account_id}/deposit")
def deposit(account_id: str, request: AmountRequest):
    with database() as conn:
        cursor = conn.execute(
            "UPDATE accounts SET balance_paise = balance_paise + ? WHERE account_id = ?",
            (request.amount_paise, account_id),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Account not found")
        conn.execute(
            "INSERT INTO transactions (transaction_id, kind, destination_account_id, amount_paise) VALUES (?, 'deposit', ?, ?)",
            (str(uuid.uuid4()), account_id, request.amount_paise),
        )
        row = conn.execute("SELECT balance_paise FROM accounts WHERE account_id = ?", (account_id,)).fetchone()
    return {"account_id": account_id, "balance_paise": row["balance_paise"]}


@app.post("/transfers")
def transfer(request: TransferRequest):
    try:
        with database() as conn:
            conn.execute("BEGIN IMMEDIATE")
            source = conn.execute("SELECT balance_paise FROM accounts WHERE account_id = ?", (request.source_account_id,)).fetchone()
            destination = conn.execute("SELECT account_id FROM accounts WHERE account_id = ?", (request.destination_account_id,)).fetchone()
            if source is None or destination is None:
                raise HTTPException(status_code=404, detail="Source or destination account not found")
            if request.source_account_id == request.destination_account_id:
                raise HTTPException(status_code=400, detail="Source and destination accounts must be different")
            if source["balance_paise"] < request.amount_paise:
                raise HTTPException(status_code=409, detail="Insufficient funds")
            conn.execute("UPDATE accounts SET balance_paise = balance_paise - ? WHERE account_id = ?", (request.amount_paise, request.source_account_id))
            conn.execute("UPDATE accounts SET balance_paise = balance_paise + ? WHERE account_id = ?", (request.amount_paise, request.destination_account_id))
            transaction_id = str(uuid.uuid4())
            conn.execute(
                "INSERT INTO transactions (transaction_id, kind, source_account_id, destination_account_id, amount_paise) VALUES (?, 'transfer', ?, ?, ?)",
                (transaction_id, request.source_account_id, request.destination_account_id, request.amount_paise),
            )
            balances = conn.execute(
                "SELECT account_id, balance_paise FROM accounts WHERE account_id IN (?, ?)",
                (request.source_account_id, request.destination_account_id),
            ).fetchall()
            by_id = {row["account_id"]: row["balance_paise"] for row in balances}
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Transfer could not be completed") from exc
    return {"transaction_id": transaction_id, "source_account_id": request.source_account_id,
            "destination_account_id": request.destination_account_id, "amount_paise": request.amount_paise,
            "source_balance_paise": by_id[request.source_account_id],
            "destination_balance_paise": by_id[request.destination_account_id]}


@app.get("/accounts/{account_id}/balance")
def get_balance(account_id: str):
    with database() as conn:
        row = conn.execute("SELECT balance_paise FROM accounts WHERE account_id = ?", (account_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"account_id": account_id, "balance_paise": row["balance_paise"]}


@app.get("/transactions")
def list_transactions(limit: int = 20):
    limit = max(1, min(limit, 100))
    with database() as conn:
        rows = conn.execute("SELECT * FROM transactions ORDER BY created_at DESC, rowid DESC LIMIT ?", (limit,)).fetchall()
    return [dict(row) for row in rows]

