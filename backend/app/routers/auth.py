from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core import rate_limit
from app.core.deps import CurrentUser
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas.auth import Token
from app.schemas.user import (
    AccountDelete,
    PasswordChange,
    UserCreate,
    UserRead,
    UserUpdate,
)
from app.services import accounts

router = APIRouter(prefix="/api/auth", tags=["auth"])

DbSession = Annotated[Session, Depends(get_db)]

DUMMY_HASH = hash_password("dummy-password-for-timing")
MAX_KEY_EMAIL = 254


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(request: Request, data: UserCreate, db: DbSession):
    rate_limit.enforce(
        rate_limit.register_ip, rate_limit.client_address(request), "sign-up attempts"
    )

    existing = db.scalar(select(User).where(User.email == data.email))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = User(
        full_name=data.full_name,
        email=data.email,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(
    request: Request,
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: DbSession,
):
    email = form.username.lower()
    address = rate_limit.client_address(request)
    pair_key = f"{address}|{email[:MAX_KEY_EMAIL]}"

    wait = max(
        rate_limit.login_pair.retry_after(pair_key),
        rate_limit.login_ip.retry_after(address),
    )
    if wait:
        raise rate_limit.too_many(wait)

    user = db.scalar(select(User).where(User.email == email))
    stored_hash = user.password_hash if user else DUMMY_HASH
    password_ok = verify_password(form.password, stored_hash)

    if not user or not password_ok:
        rate_limit.login_pair.record_failure(pair_key)
        rate_limit.login_ip.record_failure(address)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    rate_limit.login_pair.reset(pair_key)
    return Token(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserRead)
def read_me(current_user: CurrentUser):
    return current_user


@router.patch("/me", response_model=UserRead)
def update_me(data: UserUpdate, db: DbSession, current_user: CurrentUser):
    return accounts.update_profile(db, current_user, data.full_name)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(data: PasswordChange, db: DbSession, current_user: CurrentUser):
    try:
        accounts.change_password(db, current_user, data.current_password, data.new_password)
    except accounts.AccountError as error:
        raise HTTPException(error.status_code, error.message)
    except rate_limit.RateLimited as error:
        raise rate_limit.too_many(error.retry_after)


@router.post("/delete-account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(data: AccountDelete, db: DbSession, current_user: CurrentUser):
    try:
        accounts.delete_account(db, current_user, data.password)
    except accounts.AccountError as error:
        raise HTTPException(error.status_code, error.message)
    except rate_limit.RateLimited as error:
        raise rate_limit.too_many(error.retry_after)