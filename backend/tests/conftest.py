from pathlib import Path
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app


@pytest.fixture()
def db_path(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    path = tmp_path / "test_accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    return path


@pytest.fixture()
def client(db_path: Path) -> Iterator[TestClient]:
    app = create_app(str(db_path))
    with TestClient(app) as test_client:
        yield test_client
