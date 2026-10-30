import pathlib
p = pathlib.Path("C:/Projects/daftar-moaven/src/components/app/CreateMeetingScreen.tsx")
s = p.read_text(encoding="utf-8")
s = s.replace("courseName, className, isTeaching, conflicts, editing, addMeeting, updateMeeting, onDone,", "courseName, isTeaching, conflicts, editing, addMeeting, updateMeeting, onDone,")
p.write_text(s, encoding="utf-8")
print("done")