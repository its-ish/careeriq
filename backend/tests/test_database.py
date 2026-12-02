from sqlalchemy import inspect, text

from app.db.session import SessionLocal, engine


def test_database_connection_works():
    with SessionLocal() as db:
        assert db.execute(text("select 1")).scalar_one() == 1


def test_users_table_has_expected_columns():
    columns = {column["name"] for column in inspect(engine).get_columns("users")}

    assert columns == {"id", "full_name", "email", "password_hash", "created_at"}