@echo off
cd /d "%~dp0."
set "MSG=%~1"
if "%MSG%"=="" set "MSG=feat: build"
git add -A
git commit -m "%MSG%" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
git push origin master
