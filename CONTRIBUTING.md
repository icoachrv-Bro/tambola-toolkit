# Contributing to Tambola Toolkit

Thanks for helping Tambola/Housie hosts everywhere. Contributions of all
sizes are welcome — bug reports and host feedback are as valuable as code.

## Reporting issues

- Search existing issues first to avoid duplicates.
- For a bug, include: what you did, what you expected, what happened,
  and your browser/device. A screenshot helps.
- **Never post player data** — no player names, phone numbers, payment
  details or screenshots containing them. Replace real names with
  examples like "Player A".
- Feature requests from people who actually host games are especially
  welcome: tell us which part of running your game takes the longest.

## Making changes

1. Fork the repository and create a branch for your change.
2. Keep it dependency-free: the app must keep working by opening
   `index.html` directly and on GitHub Pages, with no build step.
3. Ticket logic belongs in `src/tambola.js` (shared by browser and Node);
   page wiring belongs in `app.js`.
4. Add or update tests in `test/` for any logic change.
5. Run the tests before opening a pull request:

   ```bash
   npm test
   ```

6. Open a pull request describing what changed and why. Small, focused
   PRs get reviewed fastest.

## Ground rules

- No player data anywhere in the repo, issues or PRs.
- No fake engagement (stars, downloads, users) — growth must be real.
- This is an organizer utility: features for payments, betting or prize
  handling are out of scope.
