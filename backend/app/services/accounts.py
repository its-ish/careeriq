from sqlalchemy.orm import Session

from app.core import rate_limit
from app.core.rate_limit import RateLimited
from app.core.security import hash_password, verify_password
from app.models import User


class AccountError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _check_password(user: User, supplied: str, message: str) -> None:
    key = f"user:{user.id}"
    wait = rate_limit.account_password.retry_after(key)
    if wait:
        raise RateLimited(wait)
    if not verify_password(supplied, user.password_hash):
        rate_limit.account_password.record_failure(key)
        raise AccountError(400, message)
    rate_limit.account_password.reset(key)


def update_profile(db: Session, user: User, full_name: str) -> User:
    user.full_name = full_name
    db.commit()
    db.refresh(user)
    return user


def change_password(db: Session, user: User, current: str, new: str) -> None:
    _check_password(user, current, "Current password is incorrect")
    if verify_password(new, user.password_hash):
        raise AccountError(400, "New password must be different from the current one")
    user.password_hash = hash_password(new)
    db.commit()


def delete_account(db: Session, user: User, password: str) -> None:
    _check_password(user, password, "Password is incorrect")
    db.delete(user)
    db.commit()