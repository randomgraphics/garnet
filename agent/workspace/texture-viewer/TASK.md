# Task: Ship Garnet Texture Viewer for VS Code

## Overview
**Done.** The user published [Garnet Texture Viewer 1.6.0](https://marketplace.visualstudio.com/items?itemName=RandomGraphics.garnet-texture-viewer). The Marketplace installation was verified in the Default and Agents profiles on Windows x64. Release tag `texture-viewer/v1.6.0` points to `09b81184f`. The subsequent cleanup is separate from the published package.

The catalog maps 1,014 of 1,037 entries. See [format coverage](../../../src/tool/texture-viewer-vscode/formats.md) and the verification limits below. Linux, macOS, ARM64 and the VS Code web host were not tested on their target systems.
---
## Goals
1. Ship a single self-contained cross-platform read-only editor. Target desktop Windows, Linux and macOS on x64 and ARM64, VS Code web and remote/virtual files through workspace.fs. No Python, external image viewer or runtime installation.
2. Prioritize fast decoding. Use host-native browser codecs for standard images and optimized Rust compiled to portable WebAssembly for texture and high precision formats. Keep decoding off the UI thread, transfer binary buffers, index only the requested mip/face/slice, retain decoded data across display changes and avoid redecoding during navigation.
3. Open PNG, JPEG, BMP, WebP, GIF, AVIF, ICO, TGA, TIFF, QOI and PNM plus OpenEXR, Radiance HDR, DDS (legacy and DX10, BC1–7 and common raw formats), KTX1/2 (raw, BC, ETC and ASTC) and 2D ASTC. Explain unsupported compression, malformed files and size limits. First frame for animations.
4. Inspect the complete stored mip chain, six labeled cube faces, array layers and volume slices. Show current resolution and constrain depth by mip. Preserve view for comparable surfaces.
5. Report integer texel coordinates, sampled RGBA, float HDR values and swatch before display transforms. Pin an individual pixel and compare paired samples.
6. Provide mouse wheel zoom around the cursor, drag pan, double click fit, 1:1, keyboard equivalents and pixelated magnification.
7. Make the inspection and settings panel switch between right and bottom, persist the choice and keep controls reachable when resized.
8. Offer RGBA, RGB, single R/G/B/A, transparency checker, exposure in stops and an HDR log luminance histogram including outliers. Exposure scales linear RGB by 2^EV without changing alpha or samples.
9. Support automatic color interpretation, explicit sRGB, linear or gamma 2.2. Use the sRGB piecewise transfer function and keep alpha independent.
10. Deliver an installable universal VSIX, license notices, documented commands, limitations and repeatable locked build/test steps. Verify an isolated install.
11. Register and publish on Visual Studio Marketplace under the user's authenticated publisher. Check ID and version availability, publish the tested artifact and confirm the listing. Never store credentials. Do not claim publication without evidence.
12. Compare two files or any Git revision using the installed JohnCole Pixel Diff README as reference. Provide linked horizontal and stacked views, swipe, flip, binary overlay and heatmap, threshold, changed counts, and paired inspection. Define mismatched sizes and surface availability. Avoid hijacking SCM editors or unprompted LFS downloads. Verify LFS content size and SHA-256 before display. Offer explicit fetch for missing objects.
13. Reload rebuilt textures without closing the editor. Make errors recoverable. Keep file access on the host and restrict script execution and local resource access. Preserve unrelated changes.
14. Inventory D3D9, DXGI for D3D10-12, Vulkan, OpenGL and Metal formats, expand container support and record non-decodable cases. Use integer defaults for typeless storage. Offer compatible alternate views of original bytes without conversion, with block and plane layout validation.
15. JPEG XL, current profile installation, separate default picture and diff options, feature overview, independent fixtures and library CIT integration.
16. Log errors and slow operations to OS temp on desktop with two 512 KiB files. Avoid source names and contents.
17. Draw an XOR pixel grid when zoomed in, add a persistent disable control, and dock below by default without overriding saved positions.
18. Show normalized components as decimal integer, hexadecimal bits and normalized float.
19. Explain controls with tooltips and allow independent channel selection.
20. Mark the pinned texel in each visible image and track it through zoom and pan.
21. Group API aliases by storage and interpretation in both format selectors. Verify local profiles and document Linux Remote SSH installation.
---
## Design
Host owns file selection, bounded reads and watches. A CSP-restricted webview displays two canvases and a responsive inspector. A worker owns original samples, processes selected surfaces and generates histogram and diff data. Rust checked readers handle specialized formats. Compare integer samples in a common code range and normalize them when comparing with floats. Never use tone-mapped canvas values for measurements.
---
--- PROGRESS (resume from "Last completed" / "In progress") ---
Last completed: 4.34 Code and guides reviewed. All 31 viewer CIT tests passed, including browser image loading and format changes without the Rust decoder. Release and Marketplace installation verified.
Phase 1.4: Published under RandomGraphics. The installed gallery ID is bd04ffa5-4a63-4861-bf8f-5e3576a21fa5. Both profiles use 1.6.0 without a version pin.
Phase 4.33: CPU performance. Both decoders matched every 8K channel value. Median reload 2.18 s, exposure 60.8 ms, histogram 184 ms, parade 204 ms, peak summed working sets 4340 MiB using six workers. All 31 viewer CIT tests passed. Verified VSIX in Default and Agents. Fresh smoke test opened only the workbench, passed on retry. No ARM hardware run. See development.md.
Phase 4.32: Histogram, Waveform, RGB Parade and RGB Overlay with saved axis, mode and channel, updated README and offline Overview. 24 viewer CIT tests passed. Installed VSIX verified on second launch after first fixture failed to open. Both profiles list 1.5.0.
Spatial benchmark (ms, median worker analysis only, horizontal/vertical): autumn_field_puresky_4k.exr 4096脳2048 EV 1038/974, derived 3840脳2160 sRGB 222/205, tiled 7680脳4320 sRGB 808/758. No native 8K asset available. Before byte LUT: 819/876 HDR, 491/476 4K, 1937/2106 tiled 8K. HDR timing regressed on this run. Cache hits below 1 microsecond on final run. See development.md.
Phase 4.30–4.31 idle message and divider removed, controls aligned, channel colors matched, visibility and Linear/HDR scale restored across editors. 23 viewer CIT tests passed. Verified new editor state and installed VSIX on retry. Both local profiles list 1.4.1.
Phase 4.29 lower-left histogram overlay, synced Viewer checkbox, bin counts and label-free format selector. 23 viewer CIT tests passed. Both profiles list 1.4.0. Installed histogram smoke passed and the complete fresh profile test passed on second launch.
Phase 4.27–4.28 compact inspector, optional histogram, exposure, five tone curves and separate output encoding. 22 viewer CIT tests passed including Python reference samples and per-image controls. Installed in both profiles. Disposable profile smoke passed on second launch after first launch failed to open the fixture.
Phase 4.26 offline Overview with three screenshot examples. 21 viewer CIT tests passed. Verified 30 packaged tags, three bundled PNGs, both profiles and direct Command Palette launch. Installed VSIX smoke test passed on retry including LFS comparison, cube navigation, gallery and independent defaults.
Phase 4.24–4.25 illustrated GPU and image diff guide, 28 verified keywords and three byte-verified public screenshots. The format list was expanded in the capture harness using the actual select options. All 20 viewer CIT tests passed. Default and Agents list 1.3.7.
Phase 4.23 user-facing Details and Overview. Verified VSIX readme and exclusion of contributor guide. All 20 viewer tests passed. Default and Agents list 1.3.6.
Phase 4.21–4.22 input encoding tooltips and checkbox-only channels. Verified four choices, tab persistence, rendered pixel and diff changes. All 20 viewer tests passed. Default and Agents list 1.3.5.
Phase 4.20 packed panel sizing and explicit RGBA difference. Verified control growth and shrinkage, both docks, hover and pinned values in Edge. All 20 viewer tests passed. Default and Agents list 1.3.4.
Phase 4.19 image click selects its controls. Verified side, stack, wipe, toggle, margin clicks, pan and 318 px bottom cap. All 20 viewer CIT tests passed. Both local profiles list 1.3.3.
Phase 4.17 active tab uses one control set. Removed Unpin, aligned inspector columns and verified both docks. All 20 viewer CIT tests passed. Installed editor test passed on retry after a fresh profile did not open the fixture. Default and Agents profiles verified at 1.3.2.
Phase 4.16 partial improvement. In the isolated Explorer test with cube BMPs, dark samples dropped from about 130–220 ms to 50–95 ms. Separate webviews still have a startup gap. Host tests verify bounded preview and LFS fallback.
Phase 4.15 shared inspector verified below independently scrollable controls in both docks. All 20 viewer tests passed.
Phase 4.14 context menu. All 20 viewer tests passed. Packaged Windows VS Code check passed on retry (first run did not open the image). Verified right-click Git LFS comparison and overview. Control-click simulated in Edge, macOS untested. Both local profiles list 1.3.1.
Phase 4.13 kept prior frames interactive until replacements decode. All 20 viewer tests passed, including delayed, stale and broken transitions. Verified version 1.3.0 in both local profiles.
Phase 4.12 compact readings. Edge verified paired positions, pinned values across tabs and minimum widths at 235 px.
Phase 4.11 per-image filename tabs. Edge verified paths, duplicate basenames, keyboard and pointer selection, independent mip, view, input and histograms.
Phase 4.10 fixed panel bounds. Edge verified identical canvas, stage and panel bounds through inspection, pin and release in each dock.
Phase 4.9 viewer panel. All 20 viewer CIT tests passed, including slider and direct wipe dragging. Inspected bottom and narrow side layouts in Edge. Version 1.2.4 verified in both local profiles.
Phase 4.8 filename labels and full path tooltips. Host and Edge tests passed, including duplicate filenames.
Phase 4.7 removed API names from format displays. All 20 viewer CIT tests passed. Verified 397 installed labels without API names and version 1.2.3 in both local profiles.
Phase 4.6 spaced low-to-high labels. All 20 viewer CIT tests passed. Verified raster labels in Edge, 397 installed format labels and version 1.2.2 in both local profiles.
Phase 4.5 direct pin movement. All 20 viewer CIT tests passed including single and paired pin changes. Verified 1.2.1 in both local profiles.
Phase 4.4 grouped 1014 API aliases into 397 storage interpretations. All 20 viewer CIT tests passed. Installed VSIX files matched the build. Remote Linux instructions documented, remote session untested.
Phase 4.3 pinned marker follows pan, zoom, paired display and unpin in Edge.
Phase 4.2 tooltips and channel selection. 14 targeted tests passed with mask, alpha, reset and tooltips.
Phase 4.1 normalized component inspection. 14 targeted tests passed including paired Edge inspection, SNORM endpoints, mixed formats and JPEG XL 16-bit.
Phase 1.1: cargo fmt --check and release build passed. Wasm decoded cube1.dds (16x16, 5 mips, 6 faces) and RF001.dds (512x512 BC1, 10 mips).
Phase 1.2: Edge test passed for Wasm loading, cube face and mip navigation, anchored zoom, pan, fit, pinning and dock persistence.
Phase 1.2a: Git LFS 3.7.1 test passed on Windows with two commits, ordinary blob, local object, declined and approved missing-object fetch, wrong SHA-256 and unchanged working copy.
Phase 1.2b: Edge passed linked layout, binary and heatmap color, threshold, wipe and toggle. One changed blue pixel exposed and fixed a channel-selection bug.
Phase 1.3: npm test passed all 9 tests on Windows. Edge exercised PNG, BMP, JPEG, TGA, cube DDS, PPM, invalid-file recovery and diff. Wasm covered DDS array/volume/BC1-7, KTX1/2, ETC, ASTC, EXR and HDR. Host mock covered watcher lifecycle and stale reads. Node measured 0.93-1.56 ms for six 512x512 BC1 instantiations including copy and decode, excluding file IO and display.
Phase 1.3a: Installed extension test exposed a stalled blob worker fetch and shadowed Git revision prompt. Moved resource fetch into the document, kept decode in the worker and named the picker distinctly. Verified in VS Code 1.151.0 on Windows x64 with six faces, mip 3 and LFS HEAD reporting 0 of 256 pixels changed. npm run package passed 9 tests.
Phase 1.3b: 14-entry VSIX archive passed ZIP integrity and isolated installation. Runtime assets and license notices present. No development dependencies shipped.
Phase 2.1: Generated SDK catalog, tested bounded decode and truncated rejection for every advertised entry. JPEG XL 8-bit alpha and 16-bit fixtures passed.
Phase 2.2: 14 tests passed, including generated fixtures, reinterpretation, cube offsets, JXL, PKM, PVR and compressed KTX2.
Phase 2.2b: Host, browser and diagnostics tests passed. Settings preserve prior associations, logs rotate after 512 KiB.
Phase 2.2c: Windows python.exe env/bin/cit.py --texture-viewer passed 15 tests, also passed inside -t. Existing Nov 13 GNtest-internal.exe then failed FX2 ray tracing IBL and E2 visual (SIGSEGV), with 140 passed, 2 failed and 1 skipped. Hosted CircleCI job added but not run.
Phase 2.3a: ARM ASTC 5.3.0 decoder compiled with Zig 0.14.1, tested 2D/3D HDR samples, FXT1 and ATC. Bounded size and truncation checks passed for 1014 mapped names.
Phase 2.3: 1.1.0 VSIX integrity and installation passed. Isolated VS Code on second launch opened cube mip 3, LFS HEAD diff 0/256 and overview settings. Regular profile lists 1.1.0. Defaults left off. cit.py -l passed after formatting and cit.py --texture-viewer passed 18 tests, including Edge worker 2D/3D HDR and Wasm import/memory assertions.
Remaining: See formats.md for unsupported PVRTC2, D24FS8, MULTI2, generic compressed GL, opaque resources and non-image tokens. Palette inspection is index-only. No full GPU conformance, Basis fixture, hosted CircleCI or other OS validation.
Phase 3.1: All 18 viewer CIT tests passed. Edge screenshot confirmed RGB inversion at grid edges and intersections, unchanged interiors, disabled grid at 1:1, paired views and saved panel/visibility. VS Code lists 1.1.1 in current profile.
Phase 4.18: White-only control in disposable Windows VS Code flashed on all five switches between the six cube BMPs, about 51–67 ms (white 255 to 19 to 255). Repeatable script also passed with empty BMP files. The editor releases the previous webview before resolving the next one.
In progress: None. Task complete.
Verification limits: The disposable profile sometimes opened an empty workbench on its first launch. Relaunching the installed extension passed. Edge tested the UI independently of the VS Code web host. No exhaustive format variant, theme, keyboard, platform or memory stress coverage.
Artifact: src/tool/texture-viewer-vscode/garnet-texture-viewer-1.6.0.vsix (generated locally, ignored by Git)
SHA-256: 4378542A6825E1E5A982D12E0F3E3F18F80B78E957B153F47C7B0866DD6CD9AB
--- END PROGRESS ---
--- REFERENCE ---
src/tool/texture-toolbox/README.md and installed JohnCole.image-diff-for-vscode README
--- BUILD / CI ---
Work in src/tool/texture-viewer-vscode. Use npm ci, npm run build, npm test, npm run package. No engine build changes.
--- WORKFLOW / CONVENTIONS ---
Track observed results separately from the plan. A platform target is not proof of a run. Fix failures and repeat affected checks before packaging. Use atomic verified local commits with task status.

## Feature verification plan
| Goal | Test procedure and pass condition |
| --- | --- |
| 1 | Load the same VSIX in isolated desktop instances on each OS/architecture and a browser host. Open local and virtual resources. Verify no native module imports or shell requirements. Exercise actual extension activation and URI reads on available hosts. Record unavailable targets. |
| 2 | Time cold and warm representative decodes, record dimensions and machine context. Trace wheel and pan actions to confirm no decode calls. Confirm worker messaging does not stall controls and repeated adjustments coalesce. Use measurements rather than assuming a speed guarantee. |
| 3 | Feed deterministic byte fixtures and repository textures through production decoders. Check dimensions and expected components for raw, block and float cases. Test corrupt/truncated headers, supercompression, invalid selections and oversized inputs. Reopen valid data after failures. |
| 4 | Use distinct colors per mip, face, layer and depth. Read first and last indices, change levels and verify halved dimensions, clamped slice and correct offsets. Check a real cube file. |
| 5 | Hover corners and outside edges, pin then move away. Compare known RGB, alpha, negative and above-one values before and after exposure. Verify both A/B readings. |
| 6 | Use real mouse events. Check that the texel under wheel anchor stays fixed, drag changes offset, double-click restores fit and 1 selects 100%. Check linked motion in two panes. |
| 7 | Switch layout, resize wide/narrow, reload, confirm persistence and scroll access. Check controls by keyboard and confirm readable theme colors. |
| 8 | Use red, half-alpha, black and HDR fixtures. Verify grayscale channel isolation, alpha, transparent background, histogram population and a doubling for +1 EV before clipping. |
| 9 | Compare black, transfer breakpoints, mid-gray and white to independent reference numbers. Verify linear 0.5 maps to about 188 in sRGB, raw 0.5 to 128 and alpha is unchanged. |
| 10 | Audit packaged files for required entrypoints, worker, Wasm, licenses and absence of credentials, source trees and node_modules. Install via code --install-extension in temporary directories and check ID/version. |
| 11 | Check vsce ls-publishers and publisher identity, then publish --packagePath and verify Marketplace version if credentials exist. Otherwise report exact outstanding action. |
| 12 | Use identical and one-pixel-different fixtures, alpha-only changes, mismatched sizes and a temporary Git repository. Verify counts, tolerance boundaries, binary and heatmap colors, linked transforms, wipe position, toggle and HEAD retrieval. |
| 13 | Simulate file change, deletion and recreation. Check watcher disposal, stale response rejection, error presentation and CSP. Review final git status for unrelated edits. |

--- TASK BREAKDOWN ---
Phase 1: Build and deliver
  Task 1.1: Compile portable surface readers in src/*.rs
    Verify: Cargo release build, then goals 2–4 fixtures in 1.3
    Commit: "feat(viewer): add codecs (Phase 1.1)"
  Task 1.2: Integrate extension.js, manifest, worker, viewer and diff
    Verify: Syntax and browser checks against goals 1–9 and 12–13
    Commit: "feat(viewer): integrate inspection (Phase 1.2)"
  Task 1.2a: Resolve historical blobs and LFS content by SHA-256, including pointers in the working tree
    Verify: Compare distinct revisions, missing objects, wrong hashes and local remote recovery
    Commit: "feat(viewer): read Git history and LFS (Phase 1.2a)"
  Task 1.2b: Verify comparison features as a separate checkpoint
    Verify: Pixel pairs, layouts and Git HEAD
    Commit: "feat(viewer): compare textures (Phase 1.2b)"
  Task 1.3: Add regression tests, notices, README and package
    Verify: Execute verification matrix, inspect and install VSIX
    Commit: "test(viewer): verify release (Phase 1.3)"
  Task 1.4: Publish verified package with authenticated publisher
    Verify: Marketplace listing matches installed ID and version
    Commit: "docs(viewer): record publication (Phase 1.4)"
Phase 2: GPU pixel formats and reinterpretation
  Task 2.1: Add cross-API format catalog, packed/integer/float, depth, compressed and video readers
    Verify: Iterate supported formats with bounded synthetic surfaces. Assert packed order, signed values, default integers, depth, malformed and incompatible views.
    Commit: "feat(viewer): support GPU storage formats (Phase 2.1)"
  Task 2.2: Connect texture containers and raw file opening to compatible view controls
    Verify: Browser tests switch formats, restore original, inspect exact samples, compare typeless DDS and KTX/PVR/PKM. Preserve earlier regression suite.
    Commit: "feat(viewer): reinterpret texture storage and open raw surfaces (Phase 2.2)"
  Task 2.2b: Add independent default associations and in-editor overview
    Verify: Settings round trip, Git diff and command tests
    Commit: "feat(viewer): configure viewer and overview (Phase 2.2b)"
  Task 2.2c: Run standalone regression suite through Garnet CIT
    Verify: Test-only wrapper and dedicated suite with no external texture fixtures
    Commit: "test(viewer): integrate CIT (Phase 2.2c)"
  Task 2.3: Publish coverage matrix and verify updated VSIX locally
    Verify: Regenerate inventory report, package, inspect and run installed test. Document format and environment gaps.
    Commit: "build(viewer): ship format coverage report and updated VSIX (Phase 2.3)"
Phase 3: Zoom inspection
  Task 3.1: Draw screen-space inversion lines at 8 CSS pixels per texel and default the panel below
    Verify: Browser screenshots of inverted edges and untouched interiors, 1:1 visibility, persistence, paired panes, Cit and installation.
    Commit: "feat(viewer): show optional XOR grid and dock below by default"
Phase 4: Channel inspection and help
  Task 4.1: Show integer, hex and normalized values per normalized component
    Verify: Check signed endpoints, packed fields, depth/stencil, sRGB and 16-bit images. Inspect paired images in Edge and ensure changing view clears stale values.
    Commit: "feat(viewer): inspect normalized channels as integer, hex and float"
  Task 4.2: Explain viewer controls and support channel combinations
    Verify: Exercise channel masking, reset, transparency and tooltip coverage in the webview. Run viewer CIT and verify the installed VSIX version.
    Commit: "feat(viewer): add channel checkboxes and contextual help"
  Task 4.3: Indicate pinned texels on the image in each pane
    Verify: Confirm marker position and visibility through pan, zoom, pairing and release.
    Commit: "feat(viewer): mark the pinned texel in each pane"
  Task 4.4: Group equivalent formats independently of graphics API
    Verify: Check all aliases, bit order, compatible selections, raw picker and packaged CIT. Install and verify VSIX.
    Commit: "feat(viewer): group pixel formats by storage and interpretation"
  Task 4.5: Move an existing pin on a different texel click and release on a same-texel click
    Verify: Check coordinates, markers and sample updates in single and paired panes, then run viewer CIT and verify installed VSIX.
    Commit: "fix(viewer): move the pin directly between texels"
  Task 4.6: Show channels from low bits to high bits with spaces before each channel and modifier
    Verify: Inspect packed and padded layouts, raster labels, raw picker, original and reinterpreted menus. Run viewer CIT and verify both installations.
    Commit: "fix(viewer): space format labels in low-to-high bit order"
  Task 4.7: Show only API-independent pixel format names in menus, tooltips, raw picker and decode errors
    Verify: Check generated names against all storage views and inspect webview options and tooltips. Run viewer CIT, package and verify installation.
    Commit: "fix(viewer): remove API aliases from pixel format displays"
  Task 4.8: Identify images by filename with full path tooltips instead of letter prefixes
    Verify: Check name and path handling in the host and webview, including duplicate basenames, diff controls and single-image samples.
    Commit: "fix(viewer): identify images by filename and show full paths on hover"
  Task 4.9: Consolidate all viewer controls and status in the dockable panel
    Verify: Check both docks, narrow windows, wipe interaction and all viewer CIT tests. Package and install.
    Commit: "feat(viewer): move controls and status into the dockable panel"
  Task 4.10: Keep panel dimensions stable throughout pointer movement and pin changes
    Verify: Compare panel, image and stage bounds before hover, during inspection, after pin, on exit and on release in both docks.
    Commit: "fix(viewer): keep panel dimensions independent of texel content"
  Task 4.11: Add a persistent filename header with full path tooltips and active comparison tabs
    Verify: Test duplicate basenames, mouse and keyboard selection, independent display settings, formats, subresources and histograms. Confirm both texel readings and delta survive tab switches. Run viewer CIT and install.
    Commit: "feat(viewer): select per-image controls with filename tabs"
  Task 4.12: Compact paired samples and prevent reflow below a readable minimum
    Verify: Check side-by-side and stacked layouts, values through tab switches, clipped narrow viewports, fixed bounds, CIT and installed VSIX.
    Commit: "feat(viewer): fit paired texel readings in a stable panel layout"
  Task 4.13: Keep the last rendered image and UI visible until its replacement is ready
    Verify: Delay and reorder loads, inspect frames during the switch, fail a replacement and verify recovery. Check retention for hidden editors, viewer CIT, packaging and install.
    Commit: "fix(viewer): keep the current frame visible during image switches"
  Task 4.14: Move Compare, Git, Reload, Overview and panel docking into the context menu
    Verify: Check right-click, single-button Mac interaction, keyboard access, Git availability, docking and file actions. Rebuild, test and install.
    Commit: "feat(viewer): move secondary actions to the context menu"
  Task 4.15: Place a shared texel area below the scrollable file controls in both docks
    Verify: Assert structural separation from the tab panel, full-width placement below controls, two horizontal samples below and two vertical samples on the right. Verify geometry, pinned values and order through tab switches and control scrolling. Inspect both layouts, run viewer CIT, package and install.
    Commit: "fix(viewer): dock shared texel readings below file controls"
  Task 4.16: Reduce blank time when VS Code creates a new Explorer preview
    Verify: Switch between cube BMPs in isolated VS Code, measure rendered output and distinguish host-controlled gaps from viewer startup. Test first frame and fallback paths.
    Commit: "perf(viewer): accelerate the first paint of Explorer previews"
  Task 4.17: Group controls by function, align paired readings and remove the Unpin button
    Verify: Review both docks visually, test same-texel and Escape release, run viewer CIT, package and install.
    Commit: "feat(viewer): align inspection controls and simplify pin interaction"
  Task 4.18: Isolate Explorer flashing with a solid white custom editor
    Verify: Launch VS Code with a disposable extension and profile. Click six Explorer items and sample a white patch of the editor on every switch. Compare to the actual viewer.
    Commit: "test(viewer): isolate VS Code preview flashing with a white-only editor"
  Task 4.19: Activate the clicked image tab and cap unused vertical space in the bottom dock
    Verify: Click through side, stacked, wipe and toggle layouts, pan, check active settings and shared pin. Verify dock height on tall and short screens and run viewer CIT.
    Commit: "fix(viewer): select the clicked image and limit bottom panel height"
  Task 4.20: Pack the panel around its controls and clarify the shared RGBA difference
    Verify: Measure natural height, growth and clipping in Edge. Check hover and pinned differences and both docks. Run viewer CIT and install.
    Commit: "fix(viewer): size the panel to its packed controls and label differences"
  Task 4.21: Remove Raw from Input and clarify encoding tooltips
    Verify: Check four options and tooltips, tab persistence and rendered RGB values in viewer CIT. Package and install.
    Commit: "fix(viewer): simplify input color encoding choices"
  Task 4.22: Remove the duplicate channel preset dropdown
    Verify: Check the channel mask, displayed pixels and diff statistics in the browser. Run viewer CIT and install.
    Commit: "fix(viewer): use checkboxes as the only channel controls"
  Task 4.23: Lead Marketplace details with GPU inspection, keep contributor instructions out of the package
    Verify: Inspect packaged README, manifest and overview. Run viewer CIT, install and verify the release.
    Commit: "docs(viewer): focus Marketplace details on texture inspection"
  Task 4.24: Show GPU inspection, format selection and image comparison in the user guide
    Verify: Capture the real webview with sample DDS and PNG files, inspect screenshots, confirm non-LFS images and packaged links, run viewer CIT.
    Commit: "docs(viewer): capture cubemap, format and diff screenshots" then "docs(viewer): illustrate texture inspection and image comparison"
  Task 4.25: Improve Marketplace search metadata for image viewing, diff and GPU textures
    Verify: Check VSIX description, keywords and URLs. Verify Marketplace access before publishing.
    Commit: "feat(viewer): expand Marketplace search metadata"
  Task 4.26: Give the in-extension Overview the same illustrated user guide as Details
    Verify: Load bundled images without the network, switch examples, check settings, responsive layout and VSIX contents. Run CIT.
    Commit: "feat(viewer): add an offline illustrated guide to Overview"
  Task 4.27: Add Reinhard, Extended Reinhard, ACES and Filmic. Keep Linear and sRGB output defaults. Move overlays to Viewer.
    Verify: Check Python curve reference values, custom gamma, white point, EV, negative RGB, alpha and measurement independence. Verify per-tab and reset behavior, screenshots and installed package.
    Commit: "feat(viewer): implement HDR display curves and output encoding" then "feat(viewer): expose tone mapping and group viewer overlays"
  Task 4.28: Hide luminance by default and compact the inspector
    Verify: Confirm histogram toggle across docks, check screenshots, hover stability and installed editor.
    Commit: "fix(viewer): compact panel controls and make luminance optional"
  Task 4.29: Anchor a collapsible I/R/G/B/A histogram in the lower-left image corner
    Verify: Count known samples on linear and EV axes, switch surfaces, tabs and docks, verify unchanged geometry, keyboard close and installed package.
    Commit: "feat(viewer): compute channel histograms on demand" then "feat(viewer): anchor the histogram over the image"
  Task 4.30: Remove the idle right-click reminder and collapse its row
    Verify: Check idle status, errors, context menu and updated screenshots. Run viewer CIT.
    Commit: "fix(viewer): hide the idle command reminder"
  Task 4.31: Persist histogram visibility and refine the controls across both docks
    Verify: Test restore and close paths, inspect UI in both docks, run CIT and check installed VSIX.
    Commit: "fix(viewer): persist histogram visibility across editors" then "style(viewer): align controls and clarify channel readings"
  Task 4.32: Add lazy oriented waveform, RGB Parade and RGB Overlay alongside Histogram. Preserve scale, visibility, mode, axis and channel.
    Verify: Check known patterns, five channel counts, caching, invalidation, benchmark 4K HDR and 4K/8K previews. Verify orientation, density, persistence and both docks. Refresh README and Overview, run CIT and installed test.
    Commit: "feat(viewer): accumulate bounded spatial histograms in the worker" then "feat(viewer): visualize waveform and RGB scopes" and "docs(viewer): explain spatial scopes in both guides"
  Task 4.33: Accelerate large PNG16 loads, transforms and scopes with compact buffers, parallel CPU workers and portable SIMD. Preserve ARM64, web and scalar support.
    Verify: Check typed source precision, diff, reinterpretation and parallel versus serial output. Run viewer CIT, both decoder builds and installed 7680x4320 RGBA16 fixture. Compare 1.5.0 reload 9.25 s, exposure 5.07 s, scopes 2.99/3.15 s, peak summed working sets 8185 MiB.
    Commit: "perf(viewer): reduce PNG16 storage and parallelize CPU transforms"
  Task 4.34: Simplify raster setup and inspection, align the two user guides and close out the release.
    Verify: Exercise browser decoding without a Wasm decoder, reinterpretation and restoration. Run viewer CIT and check installed Marketplace metadata and the release tag.
    Commit: "refactor(viewer): simplify raster setup and preserve native decoding" and "docs(viewer): align inspection guides and complete the release record"
--- SUMMARY OF FILES TO TOUCH ---
src/tool/texture-viewer-vscode and agent/workspace/texture-viewer
