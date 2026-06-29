@echo off
echo =======================================================
echo NetZero LCA Agent - Git Push Utility
echo Target: https://github.com/moeednazki/LCA-calculator---antigravity
echo =======================================================
echo.

git init
git remote remove origin 2>nul
git remote add origin https://github.com/moeednazki/LCA-calculator---antigravity
git branch -M main

:: Configure git author credentials locally for this repository
git config user.email "moeednazki@users.noreply.github.com"
git config user.name "moeednazki"

git add .
git commit -m "Configure regional concrete guidelines, time-phased S-Curves, FIDIC variation notices, EPD PDF parser, and standalone Windows executable run_app.exe"
echo.
echo Pushing to GitHub...
git push -u origin main
echo.
echo Sync completed.
pause
