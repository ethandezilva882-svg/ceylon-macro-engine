import pandas as pd
out = []
for f in ["policy_rates", "ccpi", "ncpi", "fx_monthly_avg"]:
    try:
        xl = pd.ExcelFile(f"Data/{f}.xlsx")
    except Exception as e:
        out.append(f"{f}: ERROR {e}")
        continue
    for s in xl.sheet_names[:4]:
        df = pd.read_excel(xl, sheet_name=s, header=None)
        out.append(f"=== {f} | sheet '{s}' | shape {df.shape}")
        def show(i):
            cells = [f"{j}:{str(v)[:16]}" for j, v in enumerate(df.iloc[i]) if pd.notna(v)]
            return f"r{i}: " + " | ".join(cells)
        n = len(df)
        for i in range(min(14, n)):
            out.append(show(i))
        if n > 14:
            out.append("...")
            for i in range(max(14, n - 5), n):
                out.append(show(i))
text = "\n".join(out)
open("inspect_out.txt", "w", encoding="utf-8").write(text)
print(text)
