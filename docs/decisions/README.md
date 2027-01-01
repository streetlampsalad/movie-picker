# Decision records

These record the stack and key choices for Movie Picker (task S1). Each comes from the research reports in [`../research/`](../research/).

A record is **Proposed** until Jack approves it, then **Accepted**. To change an accepted decision, add a new record and mark the old one **Superseded**.

| Record | Decision | Status |
| --- | --- | --- |
| [0001](0001-web-app-and-frontend.md) | A web app in TypeScript, using React, Vite and Motion | Accepted |
| [0002](0002-server-and-docker.md) | A Node and Hono server in one Docker container | Accepted |
| [0003](0003-phone-sync.md) | The server holds all state; phones use HTTP requests and Server-Sent Events | Accepted |
| [0004](0004-storage.md) | SQLite on a named Docker volume | Accepted |
| [0005](0005-plain-http-on-home-wifi.md) | Plain HTTP on the home Wi-Fi to start | Accepted |
| [0006](0006-movie-data.md) | TMDB, called only by the server and kept under its rate limit | Accepted |
| [0007](0007-specs.md) | Specs written with OpenSpec | Accepted |
| [0008](0008-quality-gates.md) | One check script, named merge gates and speed targets | Accepted |
| [0009](0009-data-on-the-phone.md) | TanStack Query on the phone, with optimistic updates | Accepted |
| [0010](0010-styling-and-gallery.md) | CSS Modules with design tokens, and a gallery page in the app | Accepted |
| [0011](0011-poster-colour.md) | The phone takes each screen's colour from the poster | Accepted |
| [0012](0012-bundled-fonts.md) | The app serves its own fonts | Accepted |

## Decided elsewhere

| Topic | Where |
| --- | --- |
| Screens and rules, including joining, batch size, when matches show and what goes in a deck | Product spec (S2) |
| Data model, API routes, deck scoring and test strategy | [Technical spec](../technical-spec.md) and [test plan](../test-plan.md) (S3) |
| Formatter and package manager | Foundations (F1, F2): see [development](../development.md#tools) |
