import pathlib
p = pathlib.Path("C:/Projects/daftar-moaven/src/components/app/CreateMeetingScreen.tsx")
lines = p.read_text(encoding="utf-8").splitlines(keepends=True)
# delete lines 611-622 (1-based) => indices 610..621
del lines[610:622]
p.write_text("".join(lines), encoding="utf-8")
print("done")