from starlette.requests import Request

from app import main


def request(forwarded):
    return Request(
        {
            "type": "http",
            "client": ("127.0.0.1", 5000),
            "headers": [(b"x-forwarded-for", forwarded.encode())],
        }
    )


def test_forwarded_header_is_ignored_by_default(monkeypatch):
    monkeypatch.setattr(main.settings, "trusted_proxy_count", 0)
    assert main.client_address(request("1.2.3.4")) == "127.0.0.1"


def test_trusted_hop_is_selected_from_the_right(monkeypatch):
    monkeypatch.setattr(main.settings, "trusted_proxy_count", 1)
    assert main.client_address(request("9.9.9.9, 1.2.3.4")) == "1.2.3.4"
    monkeypatch.setattr(main.settings, "trusted_proxy_count", 2)
    assert main.client_address(request("9.9.9.9, 1.2.3.4")) == "9.9.9.9"


def test_malformed_or_short_forwarded_chain_uses_peer(monkeypatch):
    monkeypatch.setattr(main.settings, "trusted_proxy_count", 2)
    assert main.client_address(request("1.2.3.4")) == "127.0.0.1"
    assert main.client_address(request("invalid, 1.2.3.4")) == "127.0.0.1"
