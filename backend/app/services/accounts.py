from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models import User


class AccountError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def update_profile(db: Session, user: User, full_name: str) -> User:
    user.full_name = full_name
    db.commit()
    db.refresh(user)
    return user


def change_password(db: Session, user: User, current: str, new: str) -> None:
    if not verify_password(current, user.password_hash):
        raise AccountError(400, "Current password is incorrect")
    if verify_password(new, user.password_hash):
        raise AccountError(400, "New password must be different from the current one")
    user.password_hash = hash_password(new)
    db.commit()


def delete_account(db: Session, user: User, password: str) -> None:
    if not verify_password(password, user.password_hash):
        raise AccountError(400, "Password is incorrect")
    db.delete(user)
    db.commit()