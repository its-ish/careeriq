FRONTEND = "http://localhost:5173"


def preflight(client, origin):
    return client.options(
        "/api/applications",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization",
        },
    )


def test_frontend_origin_is_allowed(client):
    response = preflight(client, FRONTEND)

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == FRONTEND


def test_unknown_origin_is_not_allowed(client):
    response = preflight(client, "http://evil.example")

    assert "access-control-allow-origin" not in response.headers