# Facturation, web version

## Deploy (any host that runs Docker: Render, Railway, Fly.io, a VPS)
    docker build -f web/Dockerfile -t facturation .
    docker run -d -p 3000:3000 -v facturation-data:/data -e GATE_PATTERN="your-moves" facturation

- Choose your OWN pattern (5+ cells). Columns are A-I left to right, rows 1-9 top to bottom.
- HTTPS is required (the session cookie is Secure). Local testing only: add INSECURE_HTTP=1.
- /data must be a persistent volume, or you lose your data on redeploy.

## Opening the door
Arcade > X / O: play your X moves in order (GATE_PATTERN, cells 1-9). It opens on the last move.
After 10 wrong games, the door ignores attempts for 1 hour (restarting the container resets this).
This is a short code: always set the in-app password too.

The app returns to the arcade after 4 minutes without activity. Save your form before stepping away: unsaved input is lost.

## Bring your existing data
In the desktop app: export a backup (ZIP). In the web app: restore it.

## Limits
- One person/tab at a time: two open tabs can overwrite each other's changes.
- Data on the server disk is not encrypted. Keep backups.
- Also turn on the in-app password (Settings) as a second lock.
- electron/lib/appLock.js contains a hardcoded master code ("Hamma") that opens the in-app password.
