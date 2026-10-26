@echo off  
powershell -NoProfile -ExecutionPolicy Bypass -Command "gc src\\server\\services\\meetings.ts | out-file -encoding utf8 src\\server\\services\\meetings.new.ts"  
ren src\\server\\services\\meetings.new.ts src\\server\\services\\meetings.ts  
