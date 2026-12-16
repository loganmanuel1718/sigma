# Contributing to Sigma

Start with a small reproducible example. For a new tool or a file format change, describe the expected editing behavior in an issue before a large rewrite. Keep personal designs, credentials and unrelated assets out of the repository.

## Set up

Use Node 24 and npm. The browser editor works independently of the Swift host. The Mac target needs Xcode with the macOS SDK, its command line tools and a logged-in desktop for the window test.

```sh
npm ci
npm run dev
```

The document model lives in `src/model.ts`. Use `src/editor.ts` for commands, selection and history, `src/Canvas.tsx` for pointer gestures and `src/art.tsx` for SVG rendering. The browser stores and exports documents through `src/storage.tsx`. Mac requests cross the typed interface in `src/mac.ts` and arrive at `macOS/SigmaDocument.swift`. Keep file paths and file selection in AppKit.

## Before a pull request

- Add tests for behavior changes. A file format change needs backward compatibility coverage for version 1 designs.
- Run the commands below. Run the Mac checks when changing the document format, native host, editor bridge or packaging.
- Describe any tests you could not run. Include before and after screenshots for visual changes.

```sh
npm run format
npm run build
npm test
npx playwright install chromium
npm run test:ui
```

```sh
xcrun swift-format format -i macOS/*.swift scripts/icon.swift
npm run mac:test
npm run mac:release
```

The smoke test starts a dedicated Mac application with a separate identifier and a temporary document. A successful run saves a preview of the sample canvas in `.build/preview.png`. It intercepts export data before the save sheet. Test file dialogs manually as part of the [release checklist](docs/release.md).

Contributions are accepted under the [MIT license](LICENSE). Only submit work you have permission to distribute.
