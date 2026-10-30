import pathlib
p = pathlib.Path("C:/Projects/daftar-moaven/src/components/app/CreateMeetingScreen.tsx")
lines = p.read_text(encoding="utf-8").splitlines(keepends=True)
# find line with "const [className, setClassName]"
for i, l in enumerate(lines):
    if "const [className, setClassName]" in l:
        # delete this line and following blank line
        del lines[i]
        if i < len(lines) and lines[i].strip() == "":
            del lines[i]
        print("deleted at", i+1)
        break
p.write_text("".join(lines), encoding="utf-8")