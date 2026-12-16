# Figma Desktop investigation

## Target and method

The installed macOS application identified itself as Figma Desktop 126.11.11. Local inspection produced SHA-256 `6c9ab8fddaa9f4fe25c6e8689910f6f359f76733e76876c8f775c1816280b6fc` for its packaged app.asar.

REA 6.7.0 rejected direct ASAR inventory as malformed. A separate read of the archive header found a negative size on the .codesign entry. That field is a possible explanation for the rejection. To inspect the editor-facing desktop interfaces, six ordinary files were read using the ASAR header offsets and checked against each entry’s SHA-256 before staging a temporary input directory. All six hashes matched. No Figma application code was executed or included in Sigma.

The REA CLI analyzed this directory with `analyze-javascript-application`. It produced evidence **ev_1800d48a56891bb3363194ba03b5490d8ab8ce1103a19e5cc476b024144e273d**. The [evidence summary](rea-summary.json) records the subject and input digests, selected graph IDs and relations, counts, and analyzer limitations. It omits the source and full analysis graph. The investigation used the CLI because this session lacked a registered REA tool. It made no changes to Codex registration.

## Findings and decisions

All graph findings below refer to the evidence ID above. Offsets for separate static checks are zero-based JavaScript string indices within those same hashed files.

| Question | State and evidence | Sigma decision |
| --- | --- | --- |
| How is the desktop shell separated from the web view? | **Partially answered.** The REA graph links main.js line 363 to the web-app preload with high static confidence, then maps the preload to the renderer binding. Two preload entry points appear in the summary. Separately, main.js references the shell binding around offset 710434 and loads shell.html around 711583. | Keep the document, renderer, and browser storage separate. Use SVG for the canvas and export. The desktop findings do not identify Figma’s canvas engine. |
| How does a file operation reach the host? | **Partially answered.** REA identifies an invocation of the web:writeFiles channel in web_app_binding_renderer.js line 23. The static call site at offset 4799 passes assembled output to the host. The graph did not establish the entire write path. | Offer explicit browser downloads. Keep the editable project format separate from image export. |
| What actions are exposed to designers? | **Partially answered.** Separate static inspection of main.js around offset 1384429 found an export accelerator and selection-oriented command, an all-frame PDF command, and undo/redo menu dispatch. This identifies commands, without showing their internal algorithms. | Bind common shortcuts to document operations. Use bounded snapshots for undo and redo. PDF export remains out of scope. |
| How are prototypes opened? | **Partially answered.** Separate static inspection of web_app_binding_renderer.js around offset 13491 found a prototype route carrying file and page identifiers. It did not establish transition behavior. | Link layers to same-page frame IDs and present them in an isolated view. |
| How do drawing, layout, and collaboration work internally? | **Unresolved.** No runtime inspection or remote editor analysis was performed. | Implement the interaction model independently using the public design behaviors below. Omit network synchronization. |

## Public behavior references

- Selection, navigation and nesting follow the documented [selection conventions](https://help.figma.com/hc/en-us/articles/360040449873-Select-layers-and-objects), [frame model](https://help.figma.com/hc/en-us/articles/360041539473-Frames-in-Figma-Design), and [zoom shortcuts](https://help.figma.com/hc/en-us/articles/360041065034-Adjust-your-zoom-and-view-options).
- The drawing tools cover a subset of [shape creation](https://help.figma.com/hc/en-us/articles/360040450133-Shape-tools) and [vector editing](https://help.figma.com/hc/en-us/articles/360040450213-Vector-networks).
- The component and flow controls are based on [component editing](https://help.figma.com/hc/en-us/articles/360038665934-Edit-main-components) and [auto layout](https://help.figma.com/hc/en-us/articles/5731482952599-Toggle-on-auto-layout-in-designs).
- See [prototype connections](https://help.figma.com/hc/en-us/articles/360040315773-Connect-your-prototype), [selection and page export](https://help.figma.com/hc/en-us/articles/360040028114-Export-static-designs-from-Figma), and [saving a local copy](https://help.figma.com/hc/en-us/articles/8403626871063-Save-a-local-copy-of-files) for the workflow references.

## Coverage boundary

REA parsed three JavaScript files and skipped desktop_shell.js when its static worker reached the heap limit. Its graph is marked partial. It reported 35 IPC operations and 22 dynamic channel operations. Static matches do not prove runtime registration or reachability. The investigation did not cover native modules, remote rendering code, Figma’s private file format, or synchronization protocols. The included automated tests exercise Sigma only.
