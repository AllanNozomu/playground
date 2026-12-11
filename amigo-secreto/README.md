# Amigo Secreto

Static web app (no backend, no build step).

- `/` – participant page. Opened through the shared link/QR code: pick your name, type your 4-digit password, see who you drew.
- `/setup/` – organizer page (not linked anywhere). Add participants and rules, draw, then share the link/QR and send each person their password. The current game (participants, rules, link and passwords) is saved in this browser and shown again when you reopen the page. **Novo jogo** clears it and starts from scratch.
- `/setup/#<edit data>` – the organizer's **edit link** (under "Opções avançadas" on the results page). It loads the participants, rules and single-ring option so you can change them and draw a new game. It contains no draw, and opening it on the participant page says it's an edit link.
- **Verificar link** (also under "Opções avançadas") – paste a share link to check it. If it's valid, **Restaurar este jogo** makes it the current game again with everyone's password recovered from the link (handy if the browser data was cleared or you're on another device). The rules and the single-ring option aren't in the share link, so they aren't restored.

## Run locally

    python3 -m http.server 8000
    # organizer: http://localhost:8000/setup/

Any static host works (GitHub Pages, Netlify, Vercel, etc.). HTTPS isn't required, so you can also open the laptop's address from phones on the same Wi-Fi.

## How it works

- The draw happens in the organizer's browser. Nobody draws themself, and the rules (“A cannot draw B”) are respected; if no valid draw exists, the page says so.
- Optional **single ring** rule ("Uma única corrente"): everyone forms one big chain A → B → C → … → A instead of separate smaller groups.
- The whole draw is packed into the link's `#fragment`, so nothing is stored on or sent to a server. The share link holds the names plus 3 bytes per person (their locked result) and a 2-byte salt. Each result is locked with the person's 4-digit password, and setup picks passwords so that no other 4-digit password opens it: a wrong password always shows "Senha incorreta".
- The organizer only sees the passwords, not who drew whom.
- This is light obfuscation for a game among friends, not real security: anyone who can code can read the whole draw from the link in seconds.
- The rules and the single-ring option are only in the edit link, not in the link participants get.
- The QR code fits 100+ participants.
