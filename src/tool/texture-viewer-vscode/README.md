# Garnet Texture Viewer

**Inspect GPU textures, open everyday images, and compare revisions pixel by pixel in VS Code.**

Which mip level lost the detail in a normal map? Did a new export change the alpha channel? How far did a UI element move since the last commit? Open the texture, render, or screenshot in your editor and check the pixels directly.

![DDS cubemap with the +X face at mip 0, channel controls, histogram overlay, and a pinned texel in the right panel](screenshots/cubemap.png)

*The pinned texel on the sun has a green channel value of 228. The inspector shows the same value as `0xE4` and `0.894118` before any display adjustments.*

## Explore a GPU texture

Open a **DDS, KTX, or KTX2** file from Explorer. The panel shows the surfaces stored in the file, so you can investigate an asset without exporting individual images.

| If you're checking… | Try this |
| --- | --- |
| A blurry material | Step down the **mipmap chain** from full resolution to find where detail disappears. |
| A seam in a reflection | Switch between **cubemap faces** at the same mip level and inspect the edges. |
| A volume or 3D lookup table | Move through **Z slices** to examine one cross-section at a time. |
| A texture array | Select a **layer** to check which image occupies each index. |
| A packed material map | Isolate **R, G, B, or A** in grayscale to inspect a mask, or combine channels to see how they interact. |

## Inspect a texel

Zoom with the wheel and drag to pan. At **800%** and above, the optional pixel grid marks texel boundaries. Hover to read a value, click to pin it, then click another texel to move the pin. Click the pin again or press **Escape** to release it.

**Read the same bytes in a different GPU format.** The viewer offers **397 pixel format choices** across Direct3D, Vulkan, OpenGL, and Metal. The **pixel format selector** narrows that list to compatible interpretations of the current image.

![Expanded Format selector beside the pixel grid, showing 32-bit float, integer, normalized, and sRGB interpretations](screenshots/formats.png)

For example, a four-byte texel can represent four normalized channels (`R8 G8 B8 A8 UNORM`), two half floats (`R16 G16 FLOAT`), or one float (`R32 FLOAT`). Switch between them to diagnose a missing or incorrect format tag. Choose **Original** to return to the file's interpretation. The bytes on disk stay unchanged.

- **Source** rows show stored components. **Decoded** rows show the result of decompression or expansion. Normalized integer channels include decimal, hexadecimal, and floating-point readings.
- **Typeless** color data starts as unsigned integers. Channel names run from low bits to high bits. Compatible views must also match the block layout and plane structure.
- **Raw texture dumps** open with **Garnet: Open Raw Texture…**. Supply the format, dimensions, and optional byte offset for tightly packed little-endian data.

**Check a 16-bit PNG.** Pin a pixel to see its full 16-bit channel values, even when two shades look identical on screen. For example, a value of `32768` appears as `0x8000` and `0.500008`. Exposure and tone mapping change the preview without changing those readings.

## Compare two images or a Git revision

Right-click an image and choose **Compare…** to open a second file. Choose **Git…** to compare the working file with `HEAD`, a tag, or an earlier commit. Git LFS comparisons use the actual image data when the objects are available.

![Side-by-side image diff showing changed pixels in pink around the sun and its reflection, with both RGBA readings below](screenshots/compare.png)

*The sun moved 36 pixels to the right. Highlight changes marks both edges of the sun and the shift in its reflection. The sky and mountains are unchanged. Pin a pixel to see both readings and the difference, calculated as the second image minus the first.*

| Comparison mode | Best for |
| --- | --- |
| **Side by side or stacked** | Pan and zoom both images together. Click either image to adjust its settings while keeping both texel readings visible. |
| **Wipe or toggle** | Drag the divider across a render to check alignment, or press **T** to flip between versions. |
| **Binary overlay** | See exactly which pixels exceed the tolerance. Disable channels to leave them out of the comparison. |
| **Heatmap** | Separate subtle color shifts from large errors. Check the changed-pixel count and peak difference in the panel. |

Git comparisons use the same file path in a trusted desktop or remote workspace. Git and, for LFS assets, Git LFS must be available on that host.

## View everyday images and HDR renders

Open a screenshot, photo, or render with **Reopen Editor With… → Garnet Texture Viewer**. Run **Garnet Texture Viewer: Overview** to make Garnet the default for opening images, comparing them, or both.

| Files | Supported formats |
| --- | --- |
| Images and screenshots | PNG, JPEG, JFIF, JPEG XL, WebP, AVIF, GIF, BMP, TIFF, ICO, TGA, QOI, PPM, PGM, PBM |
| HDR renders | OpenEXR, Radiance HDR, RGBE |
| GPU textures | DDS, KTX, KTX2, ASTC, PVR v3, PKM, and raw surfaces |
| GPU compression | BC1–BC7, ETC, EAC, and ASTC, including HDR and 3D blocks |

Start with **Input** set to Auto, or choose sRGB, Linear or Gamma 2.2 to interpret the source. Adjust **Exposure** in stops, then choose a **Tone mapping** curve.

- **Linear** clips at white. Use it to see where highlights exceed the preview range.
- **Reinhard** rolls highlights toward white. **Extended Reinhard** lets you set which linear intensity reaches white.
- **ACES** and **Filmic** use the Narkowicz and Uncharted 2 curves respectively.

**Output** encodes the result for display. Keep sRGB for ordinary viewing, choose Linear to skip encoding, or set Custom gamma from 0.1 to 4.0. The inspector still shows the original values. The **Viewer** section groups Checkerboard, Pixel grid and Histogram.

## Read a histogram or waveform

Click the chart icon in the lower-left corner or check **Histogram** under **Viewer**. The overlay follows the active image and the selected mip, face, layer or slice. It measures the full surface after input decoding and before exposure, tone mapping or output encoding. Panning and zooming leave the results unchanged.

| Mode | What it shows | What to look for |
| --- | --- | --- |
| **Histogram** | Counts for intensity (I, Rec. 709 luminance), red, green, blue and alpha. | Check for values concentrated at black or white. Hover or use the arrow keys to read counts. |
| **Waveform** | A single channel (I, R, G, B or A) plotted against position. | Pick A to locate an unexpected transparent strip, or I to see where highlights clip. |
| **RGB Parade** | Three separate traces on the same scale, in red, green, blue order. | Compare shadows and highlights across channels to spot a color cast. |
| **RGB Overlay** | All three color traces on one plot. | Look for neutral regions where the traces coincide, or colored fringes where they separate. |

![RGB Parade showing the red, green and blue traces of the sunset cubemap](screenshots/parade.png)

**Horizontal (X)** reads columns from left to right, with high values at the top. **Vertical (Y)** reads rows from top to bottom, with high values on the right. The parade follows the same order across or down the plot. Brighter traces mean more samples. Hover to see the source position, value range and counts.

Choose **Linear** for values from 0 to 1 or **HDR (EV)** for −16 to +16 stops, where 0 EV is 1. The end bins include out-of-range values. Press **Escape** or click **×** to collapse the overlay. Visibility, mode, orientation, channel and scale are remembered for the next image.

## Quick controls

| Action | Control |
| --- | --- |
| Zoom around the pointer or pan | Scroll or drag |
| Fit the image or switch to actual size | **F** or **1** |
| Pin, move, or release a texel | Click to pin, click another texel to move the pin, or click the pinned texel again to release it |
| Move the panel below the image or to the right | Right-click the viewer, Control-click on macOS, or press **Shift+F10** and choose the panel position |

## Format support and limits

Open **Garnet Texture Viewer: Overview → Format coverage** to check a specific layout. Support varies by container and compression variant. Animated and multipage files show one image. OpenEXR opens the first supported color image. JPEG, GIF, WebP, and AVIF support depends on the host.

The viewer is read-only. Each file can be up to 256 MiB, with a maximum of 64 megapixels per decoded surface and 32,768 pixels per axis. Available memory can lower these limits. Close unused tabs to release their images.

If a file fails to open, run **Garnet: Show Diagnostics**. Local diagnostics exclude image contents, source paths, and credentials.
