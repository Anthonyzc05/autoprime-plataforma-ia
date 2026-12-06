import os
import sqlite3
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

router = APIRouter(prefix="/auth", tags=["auth"])

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "users.db")
SECRET = os.getenv("JWT_SECRET", "cambia-esto-en-produccion")
bearer = HTTPBearer()


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                salt TEXT NOT NULL,
                created_at TEXT NOT NULL
            )"""
        )


init_db()


def hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt), 200_000
    ).hex()


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=40)
    password: str = Field(min_length=6, max_length=100)


@router.post("/register", status_code=201)
def register(data: Credentials):
    salt = secrets.token_hex(16)
    try:
        with get_db() as conn:
            conn.execute(
                "INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)",
                (
                    data.username.lower(),
                    hash_password(data.password, salt),
                    salt,
                    datetime.now(timezone.utc).isoformat(),
                ),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Ese usuario ya existe")
    return {"mensaje": "Usuario registrado"}


@router.post("/login")
def login(data: Credentials):
    with get_db() as conn:
        user = conn.execute(
            "SELECT * FROM users WHERE username = ?", (data.username.lower(),)
        ).fetchone()
    if not user or not hmac.compare_digest(
        user["password_hash"], hash_password(data.password, user["salt"])
    ):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")
    token = jwt.encode(
        {"sub": user["username"], "exp": datetime.now(timezone.utc) + timedelta(hours=12)},
        SECRET,
        algorithm="HS256",
    )
    return {"access_token": token, "token_type": "bearer", "username": user["username"]}


def current_user(cred: HTTPAuthorizationCredentials = Depends(bearer)) -> str:
    try:
        payload = jwt.decode(cred.credentials, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Sesión inválida o vencida")
    return payload["sub"]


@router.get("/me")
def me(username: str = Depends(current_user)):
    return {"username": username}