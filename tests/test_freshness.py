from datetime import datetime, timedelta, timezone

from Backend.models import DataRefresh


def add_refresh(db, days_ago):
    db.add(DataRefresh(files_downloaded_at=datetime.now(timezone.utc) - timedelta(days=days_ago)))
    db.commit()


def test_never_refreshed_is_stale(client):
    body = client.get("/api/freshness").json()
    assert body["stale"] is True
    assert body["files_downloaded_at"] is None


def test_recent_refresh_is_fresh(client, db):
    add_refresh(db, 3)
    body = client.get("/api/freshness").json()
    assert body["stale"] is False
    assert body["age_days"] == 3


def test_old_refresh_is_stale(client, db):
    add_refresh(db, 46)
    assert client.get("/api/freshness").json()["stale"] is True
