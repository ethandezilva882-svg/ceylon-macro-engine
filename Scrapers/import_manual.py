"""Manual import of CBSL Excel files from Data/ (CBSL blocks scripted downloads).

Run: python -m Scrapers.import_manual
Files expected in Data/: policy_rates.xlsx, ccpi.xlsx, ncpi.xlsx, fx_monthly_avg.xlsx
"""
import re
import sys
import os
import datetime
from pathlib import Path

import pandas as pd
from sqlalchemy import text, inspect

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from Backend.database import SessionLocal
from Backend.models import CbslRate, InflationData, ExchangeRate, DataRefresh
from Scrapers.validation import (
    validate_date, validate_numeric_range, ValidationError,
    SDFR_SLFR_RANGE, CPI_INDEX_RANGE, CPI_YOY_RANGE, EXCHANGE_RATE_RANGE, log_skip,
)

DATA = Path(__file__).resolve().parent.parent / "Data"
SOURCE_FILES = ["policy_rates.xlsx", "ccpi.xlsx", "ncpi.xlsx", "fx_monthly_avg.xlsx"]
DATE_RE = re.compile(r"^\d{2}\.\d{2}\.\d{4}$")
MONTHS = {
    "January": 1, "February": 2, "March": 3, "April": 4, "May": 5, "June": 6,
    "July": 7, "August": 8, "September": 9, "October": 10, "November": 11, "December": 12,
}
FX_CURRENCIES = ["USD", "GBP", "INR", "JPY", "EUR", "CHF", "AUD", "CAD", "SGD", "DKK", "HKD", "NZD", "NOK", "SEK"]
USD_PLAUSIBLE = (15, 420)  # LKR per USD, 1986 to now


def need(name):
    p = DATA / name
    if not p.exists():
        print(f"MISSING: {p}")
        return None
    return p


# ---------- policy rates ----------

def parse_policy_sheet(xl, sheet, ncols):
    df = pd.read_excel(xl, sheet_name=sheet, header=None)
    rows = []
    for _, r in df.iterrows():
        raw = r[1]
        if isinstance(raw, (datetime.datetime, pd.Timestamp)):
            d = raw.date()
        else:
            s = re.sub(r"\s*\(.*?\)", "", str(raw)).strip()
            if not DATE_RE.match(s):
                continue
            d = datetime.datetime.strptime(s, "%d.%m.%Y").date()
        vals = [pd.to_numeric(r[c], errors="coerce") for c in range(2, 2 + ncols)]
        rows.append((d, vals))
    return rows


def import_policy(db):
    p = need("policy_rates.xlsx")
    if not p:
        return
    print("\n--- Policy rates ---")
    xl = pd.ExcelFile(p)
    hist = parse_policy_sheet(xl, "Historical Policy Rates", 2)
    opr = parse_policy_sheet(xl, "OPR", 1)
    ins = skip_ex = bad = 0
    for d, (sdfr, slfr) in hist:
        label = f"policy date={d}"
        if pd.isna(sdfr) or pd.isna(slfr):
            log_skip(label, "missing sdfr/slfr")
            bad += 1
            continue
        try:
            cd = validate_date(d, "date")
            cs = validate_numeric_range(sdfr, *SDFR_SLFR_RANGE, "sdfr")
            cl = validate_numeric_range(slfr, *SDFR_SLFR_RANGE, "slfr")
        except ValidationError as e:
            log_skip(label, e)
            bad += 1
            continue
        if db.query(CbslRate).filter(CbslRate.date == cd).first():
            skip_ex += 1
            continue
        db.add(CbslRate(date=cd, sdfr=cs, slfr=cl))
        ins += 1
    db.commit()
    print(f"SDFR/SLFR: inserted {ins}, already existed {skip_ex}, invalid {bad}")

    cols = [c["name"] for c in inspect(db.get_bind()).get_columns("cbsl_rates")]
    if "opr" not in cols:
        print("opr column missing. Run: python -m alembic upgrade head")
        return
    set_n = 0
    unmatched = []
    for d, (v,) in opr:
        try:
            cd = validate_date(d, "date")
            cv = validate_numeric_range(v, *SDFR_SLFR_RANGE, "opr")
        except ValidationError as e:
            log_skip(f"opr date={d}", e)
            continue
        res = db.execute(text("UPDATE cbsl_rates SET opr = :v WHERE date = :d"), {"v": float(cv), "d": cd})
        if res.rowcount:
            set_n += 1
        else:
            unmatched.append(cd)
    db.commit()
    print(f"OPR: set on {set_n} rows")
    if unmatched:
        print(f"OPR dates with no matching cbsl_rates row (not stored): {unmatched}")
    return True


# ---------- inflation ----------

def parse_cpi(path):
    xl = pd.ExcelFile(path)
    df = pd.read_excel(xl, sheet_name=xl.sheet_names[0], header=None)
    out = {}
    for _, row in df.iterrows():
        parts = str(row[1]).split()
        if len(parts) != 2 or parts[1] not in MONTHS or not parts[0].isdigit():
            continue
        d = datetime.date(int(parts[0]), MONTHS[parts[1]], 1)
        out[d] = (pd.to_numeric(row[2], errors="coerce"), pd.to_numeric(row[6], errors="coerce"))
    return out


def clean_opt(v, bounds, name, label):
    if v is None or pd.isna(v):
        return None
    try:
        return validate_numeric_range(v, *bounds, name)
    except ValidationError as e:
        log_skip(f"{label} [{name}]", e)
        return None


def import_inflation(db):
    pc, pn = need("ccpi.xlsx"), need("ncpi.xlsx")
    if not pc or not pn:
        return
    print("\n--- Inflation ---")
    ccpi, ncpi = parse_cpi(pc), parse_cpi(pn)
    print(f"Parsed CCPI {len(ccpi)} months, NCPI {len(ncpi)} months")
    ins = upd = skip_ex = bad = 0
    for d in sorted(set(ccpi) | set(ncpi)):
        label = f"cpi date={d}"
        try:
            cd = validate_date(d, "date")
        except ValidationError as e:
            log_skip(label, e)
            bad += 1
            continue
        c_idx, c_yoy = ccpi.get(d, (None, None))
        n_idx, n_yoy = ncpi.get(d, (None, None))
        vals = {
            "ccpi": clean_opt(c_idx, CPI_INDEX_RANGE, "ccpi", label),
            "ncpi": clean_opt(n_idx, CPI_INDEX_RANGE, "ncpi", label),
            "ccpi_yoy": clean_opt(c_yoy, CPI_YOY_RANGE, "ccpi_yoy", label),
            "ncpi_yoy": clean_opt(n_yoy, CPI_YOY_RANGE, "ncpi_yoy", label),
        }
        if vals["ccpi"] is None and vals["ncpi"] is None:
            log_skip(label, "both indices missing/invalid")
            bad += 1
            continue
        existing = db.query(InflationData).filter(InflationData.date == cd).first()
        if existing:
            changed = False
            for k, v in vals.items():
                if v is not None and getattr(existing, k) is None:
                    setattr(existing, k, v)
                    changed = True
            upd += 1 if changed else 0
            skip_ex += 0 if changed else 1
            continue
        db.add(InflationData(date=cd, **vals))
        ins += 1
    db.commit()
    print(f"Inflation: inserted {ins}, filled gaps in {upd}, already complete {skip_ex}, invalid {bad}")
    return True


# ---------- exchange rates ----------

def import_fx(db):
    p = need("fx_monthly_avg.xlsx")
    if not p:
        return
    print("\n--- Exchange rates (monthly average) ---")
    xl = pd.ExcelFile(p)
    df = pd.read_excel(xl, sheet_name="Avg ExRate", header=None)

    hdr = None
    for i in range(len(df)):
        if str(df.iat[i, 1]).strip() == "Year":
            hdr = i
            break
    if hdr is None:
        print("Could not find the 'Year' header row. Aborting FX, nothing changed.")
        return
    colmap = {str(df.iat[hdr, c]).strip(): c for c in range(df.shape[1]) if pd.notna(df.iat[hdr, c])}
    missing = [c for c in FX_CURRENCIES if c not in colmap]
    if missing:
        print(f"Header is missing currencies {missing}. Aborting FX, nothing changed.")
        return

    records = []
    bad = 0
    year = None
    for i in range(hdr + 1, len(df)):
        row = df.iloc[i]
        if pd.notna(row[1]):
            try:
                year = int(float(row[1]))
            except (ValueError, TypeError):
                pass
        m = str(row[2]).strip() if pd.notna(row[2]) else ""
        if m not in MONTHS or year is None:
            continue
        d = datetime.date(year, MONTHS[m], 1)
        for cur in FX_CURRENCIES:
            raw = row[colmap[cur]]
            if pd.isna(raw) or str(raw).strip() in ("-", "", "nan"):
                continue
            rate = pd.to_numeric(raw, errors="coerce")
            if pd.isna(rate):
                continue
            label = f"fx date={d} currency={cur}"
            try:
                cd = validate_date(d, "date")
                cr = validate_numeric_range(rate, *EXCHANGE_RATE_RANGE, "rate")
                if cur == "USD" and not (USD_PLAUSIBLE[0] <= float(cr) <= USD_PLAUSIBLE[1]):
                    raise ValidationError(f"USD/LKR {cr} outside plausible {USD_PLAUSIBLE}")
            except ValidationError as e:
                log_skip(label, e)
                bad += 1
                continue
            records.append((cd, cur, cr))

    if len(records) < 1000:
        print(f"Only {len(records)} valid records parsed, refusing to wipe the table. Nothing changed.")
        return

    before = db.query(ExchangeRate).count()
    db.query(ExchangeRate).delete()
    db.add_all([ExchangeRate(date=d, currency=c, rate=r) for d, c, r in records])
    db.commit()
    print(f"FX: replaced {before} old rows with {len(records)} verified rows ({bad} rejected)")
    last = [(d, r) for d, c, r in records if c == "USD"][-3:]
    print("Latest USD/LKR monthly averages:", last)
    return True


def run_events():
    print("\n--- Event detection ---")
    try:
        try:
            from Backend.scheduler import run_event_detection as fn
        except ImportError:
            from Backend.event_detection import run_detection as fn
        fn()
    except Exception as e:
        print(f"Event detection failed: {e}")


def record_refresh():
    """Stamp the DB with the age of the OLDEST source file, so re-running on old files doesn't look fresh."""
    oldest = min((DATA / n).stat().st_mtime for n in SOURCE_FILES)
    when = datetime.datetime.fromtimestamp(oldest, tz=datetime.timezone.utc)
    db = SessionLocal()
    try:
        db.add(DataRefresh(files_downloaded_at=when))
        db.commit()
        print(f"\nRefresh recorded. Oldest source file is from {when.astimezone():%Y-%m-%d %H:%M}")
    finally:
        db.close()


def main():
    ok = True
    for step in (import_policy, import_inflation, import_fx):
        db = SessionLocal()
        try:
            ok = bool(step(db)) and ok
        except Exception as e:
            db.rollback()
            print(f"{step.__name__} FAILED: {e}")
            ok = False
        finally:
            db.close()
    run_events()
    if ok:
        record_refresh()
    else:
        print("\nSome imports failed or were skipped. Refresh NOT recorded.")


if __name__ == "__main__":
    main()
