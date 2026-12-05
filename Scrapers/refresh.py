"""Pull the newest CBSL downloads into Data/ and run the manual import.

Run: python -m Scrapers.refresh
"""
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "Data"

SEARCH_DIRS = [
    Path.home() / "Downloads",
    Path.home() / "OneDrive" / "Downloads",
    ROOT.parent.parent / "Data",  # the stray CCNA\Data folder Edge saves into
]

# download name pattern -> name the importer expects
FILES = {
    "policy_interest_rates*.xlsx": "policy_rates.xlsx",
    "CCPI_and_CCPI_CORE_*.xlsx": "ccpi.xlsx",
    "NCPI_and_NCPI_CORE_*.xlsx": "ncpi.xlsx",
    "IF_Monthly_Average_Exchange_Rates*.xlsx": "fx_monthly_avg.xlsx",
}


def sort_key(p):
    # CPI files carry a release date (YYYYMMDD) in the name. Others fall back to file time.
    m = re.search(r"_(\d{8})_", p.name)
    return (m.group(1) if m else "", p.stat().st_mtime)


def find_newest(pattern):
    hits = [p for d in SEARCH_DIRS if d.is_dir() for p in d.glob(pattern)]
    return max(hits, key=sort_key) if hits else None


def collect():
    DATA.mkdir(exist_ok=True)
    print("--- Collecting downloads ---")
    for pattern, target_name in FILES.items():
        target = DATA / target_name
        src = find_newest(pattern)
        if src is None:
            note = "keeping existing copy" if target.exists() else "NOTHING TO IMPORT"
            print(f"{target_name}: no download found, {note}")
        elif not zipfile.is_zipfile(src):
            print(f"{target_name}: {src.name} is not a valid xlsx, skipped")
        elif target.exists() and target.stat().st_mtime >= src.stat().st_mtime:
            print(f"{target_name}: already up to date")
        else:
            shutil.copy2(src, target)
            print(f"{target_name}: copied from {src}")


def main():
    collect()
    from Scrapers.import_manual import main as run_import
    run_import()


if __name__ == "__main__":
    main()
