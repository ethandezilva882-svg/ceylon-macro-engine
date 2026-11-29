p = "Frontend/src/App.jsx"
s = open(p, encoding="utf-8").read()
reps = [
    ('import Placeholder from "./pages/Placeholder";',
     'import Placeholder from "./pages/Placeholder";\nimport Macro from "./pages/Macro";\nimport Correlation from "./pages/Correlation";\nimport Events from "./pages/Events";'),
    ('<Route path="/macro" element={<Placeholder title="Macro Explorer" />} />', '<Route path="/macro" element={<Macro />} />'),
    ('<Route path="/correlation" element={<Placeholder title="Correlation" />} />', '<Route path="/correlation" element={<Correlation />} />'),
    ('<Route path="/events" element={<Placeholder title="Events" />} />', '<Route path="/events" element={<Events />} />'),
]
for old, new in reps:
    assert s.count(old) == 1, "not found once: " + old
    s = s.replace(old, new)
open(p, "w", encoding="utf-8").write(s)
print("App.jsx patched")
