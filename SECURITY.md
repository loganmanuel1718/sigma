# Security

Sigma is an early local editor. Fixes target the latest source on the main branch.

## Reporting a problem

Use the repository's **Security → Report a vulnerability** option if available. If it is unavailable, open a minimal issue asking a maintainer for a private reporting channel. Do not include exploit details, private designs, credentials or personal paths in a public issue.

In a private report, include the affected version, operating system, browser or Mac app, steps to reproduce and the impact. Use a small synthetic design where possible.

## Data boundaries

Sigma has no account service or telemetry. The web editor keeps the current draft in browser storage. The Mac app uses local documents and system file panels. The Mac host loads the bundled editor in WebKit and restricts navigation to that editor. Its JavaScript interface supports document operations and PNG, JPEG or SVG export. It does not accept a destination path from JavaScript.

The direct-download build uses Apple's hardened runtime without the optional App Sandbox. A locally ad hoc signed preview has no verified publisher. Public Mac downloads should be Developer ID signed and notarized as described in the [release checklist](docs/release.md).

A project can contain embedded images and comments. A web snapshot link contains a compressed copy of the entire design. Treat both as private when they contain sensitive work. Avoid opening unexpectedly large or untrusted files.
