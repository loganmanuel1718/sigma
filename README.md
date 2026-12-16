# Sigma

Sigma is a local-first vector design editor built with React, TypeScript, and SVG. The two posters in the starter project are editable designs. The Style guide page includes a reusable component.

![Sigma with the Orbit and Phase posters](docs/editor.png)

## Mac app

Sigma uses Swift and AppKit for documents, file panels and menus. The editor runs inside WebKit with bundled fonts and icons. It runs offline with no server or Node installation on the user's Mac. The app targets macOS 14 and later and builds for Apple silicon and Intel.

**0.1.0 is a local preview.** There is no signed public download yet. To build from source, use macOS with Xcode, Node 24 and npm.

```sh
npm ci
npm run mac:build
open release/Sigma.app
```

Use **File → New Design** for a blank window or **File → Open Sample Design** for a fresh copy of the posters. Command S saves an editable project. Shift Command S saves a new copy. The Mac app registers the `.sigma` document type and supports multiple windows.

`npm run mac:test` runs a separate native smoke test. `npm run mac:release` builds the universal app, a local preview DMG, standalone HTML, a source ZIP and SHA-256 checksums in `release/`. See [release instructions](docs/release.md) for Developer ID signing and notarization.

## Web and portable builds

Use Node 24 and npm on your development machine.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to type-check, build the web app in `dist/` and generate `dist/Sigma.html`. Open that file directly in a modern browser to work offline.

## Try a design

1. Double-click **Orbit** to edit the title. Select the frame label above the poster to change the background. The inspector accepts six-digit hex colors.
2. Use **+** beside Pages for an empty page. In the browser, save a copy before replacing a draft with **New design**.
3. Press **F** to draw a frame. Draw shapes inside it with **R**, **O**, or **L**. Use **T** for text, **P** for a path, and **Shift P** for the pencil. Drop in a PNG, JPEG, WebP, GIF, or SVG to place an image.
4. Drag a pen point to create a curve. Press Enter to finish or click the first point to close. Double-click the path to edit anchors. Option-drag an anchor to set its handles.
5. Shift-click layers to select several. Group with **⌘ G** or arrange them with **Shift A**. Edit flow, gap, and padding under Layout. Create a component with **⌥ ⌘ K**, insert it from Assets, and detach an instance via its context menu for independent editing.
6. Select a layer, open **Prototype**, and choose a top-level frame. Use **Present** and click the linked layer. The sample posters link to each other.
7. Press **⇧ ⌘ E** for PNG, JPEG, or SVG. An empty selection exports the current page. **⌘ S** saves an editable `.sigma` project. Reopen it with **⌘ O**.

Space-drag pans. Use **Shift 1** to fit the page, **Shift 2** to zoom to selection, and **?** to list shortcuts. On Windows and Linux use Ctrl for Command and Alt for Option.

## Persistence and sharing

The Mac app uses explicit Save and Save As commands with unsaved-change prompts. Browser builds keep one autosaved draft per browser origin, using IndexedDB with temporary recovery in local storage. The standalone file and a localhost site can have separate drafts. Browser storage can be cleared, and local file storage behavior varies across browsers. Keep project downloads for work you need to retain.

The web build can encode a small project as a compressed snapshot in the URL fragment. The recipient needs access to the same site. A localhost link only works with a matching local server. A snapshot contains the entire project, including comments, and anyone with the link can read it. Snapshot edits are temporary until downloaded. For sharing across machines, use the editable file.

## Scope

- Paths are individual contours with mirrored handles. The app does not implement branching vector networks or Boolean path operations.
- Auto layout supports a single row or column with content-based sizing. Instances render the source component. There are no per-property overrides, library publishing, or multiplayer cursors.
- Prototype links navigate on click within one page. Comments are stored with the project. There is no account service, live collaboration, or cloud history.
- Project interchange uses versioned Sigma JSON. Native Figma files are unsupported. Placed SVGs remain embedded images. The sample print illustrations are parameterized SVG layers.
- Editing is optimized for a desktop pointer and keyboard. Narrow screens use collapsible panels.

## Verification

```sh
npm run build
npm test
npx playwright install chromium
npm run test:ui
```

Playwright starts Vite on port 5189 by default. Set `SIGMA_URL` to test a running site or `CHROMIUM_PATH` to use an existing browser executable. The portable-build test runs when `dist/Sigma.html` exists. See [the reverse-engineering ledger](docs/research.md) for sources, observed boundaries, and limitations.

## Community and license

See [Contributing](CONTRIBUTING.md), [Security](SECURITY.md) and [Changelog](CHANGELOG.md).

Sigma is an independent project, unaffiliated with Figma. The original source and sample designs are available under the [MIT license](LICENSE). React, React DOM, Scheduler, Lucide and Inter retain their respective licenses. Builds include `THIRD-PARTY-NOTICES.txt`.
