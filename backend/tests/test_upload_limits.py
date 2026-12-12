import pymupdf

LINE = "Python developer built FastAPI services with PostgreSQL and Docker. "


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def make_pdf(pages=1, text_for=lambda number: LINE * 8, **save_options):
    document = pymupdf.open()
    for number in range(pages):
        page = document.new_page()
        page.insert_textbox(pymupdf.Rect(40, 40, 560, 780), text_for(number), fontsize=10)
    data = document.tobytes(**save_options)
    document.close()
    return data


def upload(client, headers, data):
    return client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", data, "application/pdf")},
        headers=headers,
    )


def test_text_reading_stops_once_enough_text_has_been_collected(client, monkeypatch):
    monkeypatch.setattr("app.services.resume.MAX_TEXT_CHARS", 300)
    headers = make_headers(client)
    data = make_pdf(
        pages=5, text_for=lambda number: LINE * 8 + (" LASTPAGEMARKER" if number == 4 else "")
    )

    response = upload(client, headers, data)

    assert response.status_code == 201
    text = response.json()["extracted_text"]
    assert len(text) <= 300
    assert "LASTPAGEMARKER" not in text


def test_pdf_with_more_than_twenty_pages_is_rejected(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf(pages=21))

    assert response.status_code == 400
    assert "more than 20 pages" in response.json()["detail"]


def test_pdf_with_exactly_twenty_pages_is_accepted(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf(pages=20))

    assert response.status_code == 201
    assert "FastAPI" in response.json()["extracted_text"]


def test_password_protected_pdf_is_rejected(client):
    headers = make_headers(client)
    data = make_pdf(
        encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="owner-secret", user_pw="user-secret"
    )

    response = upload(client, headers, data)

    assert response.status_code == 400
    assert "Password-protected" in response.json()["detail"]


def test_a_damaged_pdf_is_refused_without_a_server_error(client):
    headers = make_headers(client)

    response = upload(client, headers, b"%PDF-1.4\nthis is not really a pdf, just junk\n%%EOF")

    assert response.status_code in (400, 422)