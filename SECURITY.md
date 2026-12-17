# Security policy

AVRoomie is a static site: it runs entirely in your browser, has no server, no accounts and stores nothing about
you. The main risks are in the code that builds and serves it (dependencies, GitHub Actions) and in what the page
loads (see the Content Security Policy in `csp.ts`).

## Reporting a vulnerability

Please report security issues privately, not in a public issue:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability** (GitHub private vulnerability reporting).

Include what you found, how to reproduce it, and the impact you expect. You'll get an acknowledgement within
7 days. Please give us a reasonable time to fix it before disclosing it publicly.

## Supported versions

Only the live site (https://avroomie.github.io/avroomie/) and the `main` branch are supported.

## In place

- Content Security Policy: scripts only from the site itself; images only from the site and the manufacturer photo hosts
- GitHub Actions pinned to commit SHAs, with least-privilege permissions
- CodeQL code scanning and Dependabot version and security updates
- Secret scanning and push protection; `main` can't be force-pushed or deleted
