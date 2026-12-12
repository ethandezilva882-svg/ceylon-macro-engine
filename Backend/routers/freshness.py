"""
GET /api/freshness: how old the imported CBSL files are, plus the latest data months.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from Backend.database import get_db
from Backend.models import DataRefresh, ExchangeRate, InflationData
from Backend.schemas import FreshnessOut

router = APIRouter()

STALE_AFTER_DAYS = 45


@router.get("/freshness", response_model=FreshnessOut)
def get_freshness(db: Session = Depends(get_db)):
    last = db.query(DataRefresh).order_by(DataRefresh.id.desc()).first()
    when = last.files_downloaded_at if last else None
    age = (datetime.now(timezone.utc) - when).days if when else None
    return FreshnessOut(
        files_downloaded_at=when,
        age_days=age,
        stale=age is None or age > STALE_AFTER_DAYS,
        latest_inflation_month=db.query(func.max(InflationData.date)).scalar(),
        latest_exchange_month=db.query(func.max(ExchangeRate.date)).scalar(),
    )
