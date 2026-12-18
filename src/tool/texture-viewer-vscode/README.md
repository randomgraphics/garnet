# Garnet Texture Viewer

Open a GPU texture in VS Code, inspect its original samples and compare the result of a rebuild against a file or Git revision. The universal VSIX includes its decoders. Hidden viewer tabs keep their decoded images in memory to avoid reloading on return. Close unused image tabs to release memory. When an image reload fails, the last successful frame stays visible with an error in the panel. No image conversion service or system image library is required.

## Highlights

Run **Garnet Texture Viewer: Overview** from the command palette. It includes quick actions, controls for both defaults and the [API format inventory](formats.md). The viewer and diff defaults are independent and initially disabled. Turning off the picture default restores previous user associations. Diff handling watches ordinary VS Code image diff tabs. Other custom editors or SCM extensions that take over a diff first may prevent this. Pinned or dirty tabs are preserved.

Pixel formats are named by storage order, starting at the least significant bit of each little-endian word. The raw picker and texture inspector use the same format names, such as `R8 G8 B8 A8 UNORM`. An amber outline follows the pinned texel in each pane.

For Remote SSH, connect to the Linux host and run **Extensions: Install from VSIX…** in that window. Check the extension under the SSH host in the Extensions view. Git history and LFS use Git and Git LFS installed on that host.

Use **Garnet: Open Raw Texture…** to supply the format, width, height and optional byte offset for a tightly packed little-endian dump. Hover over a filename for the full path. The **Format** menu reinterprets the same bytes without rewriting the file. Block dimensions and plane structure must match. Typeless color storage starts with unsigned components. Typeless BC starts with unsigned block words. Raster formats expose their decoded RGBA storage. Inspect the source row for integer values, including 64-bit components. Rendering and numeric diff use normalized display inputs and float precision, so very close wide integers may compare equal.

## Open and navigate

Use **Extensions → … → Install from VSIX…**, then open a DDS, KTX, KTX2, ASTC, PVR, PKM, JPEG XL, EXR, HDR, RGBE, TGA, TIFF, QOI, PPM, PGM or PBM file. For PNG, JPEG, JFIF, BMP, GIF, WebP, AVIF and ICO use **Reopen Editor With… → Garnet Texture Viewer**. The editor is read-only and refreshes on file changes when the file provider supports watches.

| Action | Control |
| --- | --- |
| Zoom around a texel | Wheel, or + and − around center |
| Pan | Drag the picture |
| Fit / actual size | Double-click or F / 1 |
| Inspect / pin | Hover to inspect. Click to pin or move the pin. Click the pinned texel or press Escape to release it. |
| Pixel grid | Inverted texel boundaries appear at 800% zoom. Toggle **Pixel grid** under Display. |
| Viewer commands | Right-click the image or panel, Control-click on Mac, or press Shift+F10 for Compare, Git, Reload, Overview and panel placement. |
| Move inspector | Panel below (default) or Panel right. Your preference is saved. |
| Navigate surfaces | Select stored mip, face, layer and Z slice where present |

The inspector uses top-left coordinates, zero-based indices and decoded RGBA. For normalized channels the inspector shows decimal codes, zero-padded hexadecimal bits and normalized floats before color conversion. Signed codes use two’s complement. Decoded rows describe expanded RGBA samples, which can include synthesized channels. Byte samples are 0–255. Higher-precision normalized values and floating-point images are shown as floats, including negative and HDR values. Compression, browser color conversion and format expansion can affect decoded samples. Display settings do not change the measurements.

## Display

Use the R, G, B and A checkboxes to combine channels for display and comparison. A single channel appears in grayscale. With multiple channels, A controls transparency. At least one channel stays selected. Hover over controls for help. Auto treats ordinary images and recognized sRGB texture formats as sRGB, and other textures, OpenEXR and Radiance as linear. Override the input for untagged files. **Raw** bypasses transfer curves for data maps. The sRGB and gamma 2.2 modes decode into linear RGB. Exposure multiplies RGB by two per stop before clipping and sRGB display encoding. Alpha stays linear.

The histogram measures the selected image before exposure using Rec. 709 luminance coefficients, four bins per stop and logarithmic count heights. The middle is luminance 1. End bins include underflow, black and overflow. This viewer does not apply arbitrary ICC profiles or HDR monitor output transforms.

## Compare

Right-click and choose **Compare…**, select two files in Explorer and use **Garnet: Compare Images…**, or run the command from the palette. **Git…** compares a revision (default HEAD, also tags, hashes or HEAD~1) on the left with the working file on the right. Git comparisons use the same path in the selected revision and require a trusted filesystem workspace, desktop or remote Node extension host and Git on PATH.

- Side by side and stacked views share pan and zoom. Enable **Highlight changes** to mark changed pixels in both.
- Drag the vertical wipe divider, use the slider in the Compare panel or press T to toggle between the images.
- Binary overlay marks differences in pink. Heatmap runs from green for small changes to red for differences of one or more, on top of the first image.
- A pixel changes when the largest absolute difference across selected components exceeds tolerance. Bytes are divided by 255. Floats retain their original scale. A tolerance of 0.01 ignores about two byte steps. RGBA includes transparent pixels and alpha. RGB ignores alpha.
- Different sizes use a common top-left origin. Pixel overlays require equal dimensions. Click an image to select its controls and pin a texel. Use the filename tabs or arrow keys to switch controls without changing the pin. Each file has independent mip, layer, face, slice, format, channel and display settings. The comparison uses channels enabled on both files. Zoom and pan stay synchronized. The inspector shows both samples regardless of the selected tab. The shared texel inspector sits below the scrollable file controls in both layouts. Readings sit side by side in the bottom dock and stack in file order in the right dock. Small windows scroll inside the panel so the controls keep their minimum widths.

Git LFS pointers require Git LFS. The extension checks the local media directory first. If content is missing, an explicit Download prompt allows Git LFS to retrieve that object. Both its length and SHA-256 must match. Declining the download leaves the file unchanged. You can also run `git lfs fetch origin <revision>` and reload. History comparisons never check out another revision. Browser-only hosts support file comparison, without local Git commands.

## Format boundaries

- DDS supports legacy and DX10 headers, BC1–7, common uncompressed and floating-point formats, cube maps, arrays and volumes.
- Little-endian KTX and KTX2 support selected raw and compressed layouts. KTX2 also has Zstandard, zlib and Basis Universal transcoding paths. PVR v3 and PKM support common encodings. Use the matching HDR view for untagged ASTC. Arbitrary tiling, pitches, swizzles and orientation metadata are unsupported.
- Consult formats.md for exact coverage. PVRTC2, D3D9 D24FS8 and MULTI2, opaque resources and generic compression requests are outside current decoding support. Palette formats show indices. Planar video uses a full-range BT.601 preview. Some compressed formats expand to 8-bit values.
- JPEG XL uses jxl-oxide. Both lossy and lossless encodings exist. For lossless verification compare decoded samples with the original, including hidden RGB. The test suite includes 8-bit RGBA and 16-bit fixtures.
- Standard browser codecs decode JPEG, GIF, WebP and AVIF subject to host support. Animated and multipage inputs show one image. EXR uses the first supported color image. There is no arbitrary EXR channel or part selector.
- Files are limited to 256 MiB each. Decoded surfaces are limited to 64 megapixels and 32,768 pixels per axis. Host canvas and memory limits may be lower, especially with two large HDR images.

## Diagnostics

**Garnet: Show Diagnostics** opens garnet-texture-viewer.log in the extension host’s OS temp folder, or the output channel on browser-only hosts. Errors and reads or renders taking at least 150 ms are logged locally. The desktop log rotates at 512 KiB and retains one previous file. Repeated events are rate limited. Image contents, source paths, refs and credentials are excluded.

## Build and verify

From this directory, use Node 24 or newer, npm, stable Rust, Git and Git LFS. The browser test uses Edge on Windows or Chrome elsewhere. Set CHROMIUM_PATH for a specific Chromium executable.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run package
```

The package script builds the locked release decoder, collects Rust licenses, runs regression tests and creates the VSIX. Use `npm run build` followed by `npm test` for development. Only runtime files and notices are included. See LICENSE and the packaged third-party.txt.

Garnet CIT also invokes this suite when node_modules is present. Use python.exe env/bin/cit.py --texture-viewer from the repository root to require it explicitly. CI runs it as a separate job. The extension and its generated tests need no Garnet libraries or media.

To measure Explorer preview switching without the texture decoder, run `node test/white-switch.js PATH_TO_VSCODE`. This optional test opens an isolated profile with a white-only editor and reports sampled dark intervals. VS Code can briefly hide the editor when switching files. For local BMP, PNG, JPEG, WebP, GIF and AVIF images up to 256 KiB, the viewer embeds a browser preview in the initial page while the decoder starts.

The standalone Arm decoder in astc.wasm is bundled for reproducibility. To regenerate, extract Arm astc-encoder tag 5.3.0 (codeload tarball SHA-256 6bd248f460b90576f90a5499c0f6b8d785b3af3837bcab82607d9a3b5bba77e2) and run node build-astc.js PATH_TO_EXTRACTED_SOURCE with Zig 0.14.1. The script removes scheduler locks from an isolated copy for single-threaded WASI. The SDK inventory can be refreshed with python inventory.py SDK_SHARED_DIR VK_XML GL_XML OBJC2_METAL_PIXELFORMAT_RS.
