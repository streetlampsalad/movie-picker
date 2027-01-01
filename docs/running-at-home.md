# Running the app at home

For a Windows computer with Docker Desktop and two Android phones on the same Wi-Fi.

## Set up once

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) running and [Git for Windows](https://git-scm.com/download/win). All commands go in PowerShell.

1. Get the code. If you already have the folder, go into it and run `git pull` instead.

   ```powershell
   git clone https://github.com/streetlampsalad/movie-picker
   cd movie-picker
   ```

2. Make your settings file and open it.

   ```powershell
   copy .env.example .env
   notepad .env
   ```

3. Get your token from [TMDB's API settings](https://www.themoviedb.org/settings/api). Copy the **API Read Access Token** (the very long one), not the short API Key. Paste it straight after `TMDB_API_READ_TOKEN=`, then save. The file stays on your computer: git ignores it and it is never built into the app. Do not paste the token into a chat or a pull request.

## Start it

```powershell
docker compose up -d --build
```

The app now starts by itself whenever Docker Desktop is running. Run the same command after a `git pull` to update it.

Check the token. This should say `TMDB accepted the token.`

```powershell
docker compose run --rm app node src/server/tmdb/check-token.ts
```

Then open <http://localhost:3000> on the computer. It should show the **Movie Picker** start screen.

## Open it on the phones

1. Make sure Windows treats your Wi-Fi as a **Private** network: Settings, Network & internet, Wi-Fi, your network's properties.
2. Find the computer's address. Run `ipconfig` and read the **IPv4 Address** under your Wi-Fi or Ethernet adapter. It usually starts with `192.168.`. Ignore adapters named `vEthernet` or `WSL`.
3. On each phone, connected to the same Wi-Fi, open Chrome and go to `http://<that address>:3000`, for example `http://192.168.1.20:3000`. Type the `http://` yourself.
4. Both phones should show the start screen. Bookmark the page or add it to the home screen.

After the first phone starts a session, its screen shows a QR code the second phone can scan. If you opened the app on the computer as `localhost`, that code is no use to a phone: set `PUBLIC_URL` in `.env` to `http://<that address>:3000`.

So the address does not change later, reserve it for the computer in your router's settings (often called "DHCP reservation" or "address reservation").

To see the design system on a phone, add `/gallery.html` to that address.

## If a phone cannot open it

Try these in order.

| Check | What to do |
| --- | --- |
| Does <http://localhost:3000> work on the computer? | If not, run `docker compose ps` and `docker compose logs` |
| Does the computer's own `http://<address>:3000` work on the computer? | If not, recheck the address from `ipconfig` |
| Is Windows Firewall blocking it? | Open "Allow an app through Windows Firewall" and tick **Private** for every **Docker Desktop Backend** entry. If there is a Block rule for it under Windows Defender Firewall, Advanced settings, Inbound Rules, delete that rule |
| Is the phone on the same network? | Not guest Wi-Fi, and not mobile data. Turn off any VPN. A router setting called "AP isolation" or "client isolation" also blocks it |
| Does Chrome have permission? | On newer Android, allow **Nearby devices** for Chrome: Settings, Apps, Chrome, Permissions |

## Stop it

```powershell
docker compose down
```
