@echo off
rem Opens a public https link to the app running on http://localhost:4000 (start it first with: npm start).
rem Uses a free Cloudflare quick tunnel: stable, no password page. Look for the line
rem   "Your quick Tunnel has been created! Visit it at: https://....trycloudflare.com"
rem and share that address. It changes each time this script is started. Press Ctrl+C to stop.
title Vouchify public link
:loop
echo [%date% %time%] Starting Cloudflare tunnel to http://localhost:4000 ...
"C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --no-autoupdate --url http://localhost:4000
echo [%date% %time%] Tunnel stopped. Restarting in 5 seconds (the address will change)...
timeout /t 5 /nobreak >nul
goto loop
