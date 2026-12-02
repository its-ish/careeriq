from app.core.security import hash_password, verify_password


def test_hash_is_not_the_plain_password():
    password = "CorrectHorse123"

    assert hash_password(password) != password


def test_correct_password_verifies():
    password = "CorrectHorse123"

    assert verify_password(password, hash_password(password)) is True


def test_wrong_password_fails():
    assert verify_password("WrongPassword", hash_password("CorrectHorse123")) is False


def test_same_password_gives_different_hashes():
    password = "CorrectHorse123"

    assert hash_password(password) != hash_password(password)