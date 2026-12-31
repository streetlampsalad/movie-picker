# 0005: Plain HTTP on the home Wi-Fi to start

Status: Proposed. Jack has been asked whether the limits below matter.

## Context

Phones open the app at `http://<computer's address>:3000` on the home Wi-Fi. Browsers treat that as insecure and switch some features off.

## Decision

Start with plain HTTP. Revisit after the movie night trial (P8).

## What it costs

- The app cannot keep the screen on. Swiping keeps a phone awake anyway, so this mostly affects waiting for the other person.
- No full install to the home screen. A bookmark or shortcut covers it.
- No offline use and no clipboard.

## Not chosen

HTTPS from the start. It needs setup before first use: Tailscale on both phones, a domain name with a certificate issued by DNS challenge, or a local certificate authority installed on each phone. None of these has been tested. Nothing else in these records changes if HTTPS is added later.

## What follows

- The product spec must not depend on any feature listed under "What it costs".
- `localhost` counts as secure, so tests on `localhost` will not catch a missing feature. A browser test loads the app by a non-local address.
- The computer needs a fixed address in the router, its Wi-Fi set to Private, and Docker Desktop allowed through Windows Firewall. Task F4 checks this on the real phones.

Source: [architecture report](../research/r3-architecture-and-performance.md#how-the-phones-reach-the-app).
