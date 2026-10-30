import pathlib
p = pathlib.Path("C:/Projects/daftar-moaven/src/components/app/CreateMeetingScreen.tsx")
lines = p.read_text(encoding="utf-8").splitlines(keepends=True)
for i, l in enumerate(lines):
    if "const [pickClass, setPickClass]" in l:
        del lines[i]
        if i < len(lines) and lines[i].strip() == "":
            del lines[i]
        print("deleted at", i+1)
        break
# remove the line that opens class picker
for i, l in enumerate(lines):
    if 'if (t === "teaching") setPickClass(true);' in l:
        # remove this line and the comment line above
        del lines[i]
        if i > 0 and "شیت انتخاب کلاس" in lines[i-1]:
            del lines[i-1]
        print("removed trigger")
        break
p.write_text("".join(lines), encoding="utf-8")