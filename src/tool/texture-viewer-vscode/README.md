# Garnet Texture Viewer

Inspect **GPU textures and everyday images** directly in VS Code. Open a DDS cubemap, step through the depth slices of a 3D texture, or compare a compressed texture with its source PNG. Zoom in to read individual texels without converting the file first.

## Explore a GPU texture

| What you want to check | What to do |
| --- | --- |
| **Mipmaps** | Start at mip 0 for full resolution. Step through the stored levels to see where fine details disappear. |
| **Cubemaps** | Select a face to inspect each direction. Switch mip levels to check how reflections change at lower resolutions. |
| **3D textures** | Move through Z slices to inspect a volume one cross-section at a time. |
| **Texture arrays** | Switch layers to check individual images in the same texture. |
| **Channels** | Isolate alpha to check a cutout, or view a single color channel in grayscale to inspect a packed mask. |

The texture panel shows the controls available for the open file. Click a texel to pin it, then change the exposure or channel selection while keeping its values in view.

## Open an image

Open a texture from Explorer. If another editor opens, use **Reopen Editor With… → Garnet Texture Viewer**. To choose Garnet as your default image viewer or image comparison tool, run **Garnet Texture Viewer: Overview** from the Command Palette. You can enable either option independently.

| File type | Formats |
| --- | --- |
| GPU textures | DDS, KTX, KTX2, ASTC, PVR v3, PKM |
| HDR images | OpenEXR, Radiance HDR, RGBE |
| Everyday images | PNG, JPEG, JFIF, JPEG XL, WebP, AVIF, GIF, BMP, TIFF, ICO |
| Other images | TGA, QOI, PPM, PGM, PBM |

For a texture without a header, run **Garnet: Open Raw Texture…** and enter the pixel format, width, height and optional byte offset. The viewer expects tightly packed, little-endian data.

## Inspect a texel

Hover to see the coordinates and channel values. Click to pin a texel, click elsewhere to move the pin, or click the same texel again to release it. In a comparison, both images’ values stay visible together.

- **Read exact codes.** For normalized integer channels, the inspector shows decimal, hexadecimal and normalized values. For example, an 8-bit value of `128` appears as `0x80` and approximately `0.502`.
- **Check the interpretation.** Use **Format** to view the same data with a compatible pixel layout. Format names such as `R8 G8 B8 A8 UNORM` list channels from low bits to high bits. Typeless data starts with an unsigned integer interpretation.
- **Distinguish source from decoded values.** A source row shows stored components. A decoded row shows the result of decoding, which can include expanded channels. Changing the display does not rewrite the file.

## Check color and HDR detail

Choose **Auto** to infer the input encoding from the file, or select **sRGB**, **Linear** or **Gamma 2.2**. Adjust **Exposure** to reveal shadow detail or bring bright highlights into view. Each additional stop doubles the displayed linear RGB values before clipping and sRGB encoding.

The histogram shows luminance before exposure. Its center marks a luminance of 1. The inspector preserves negative and above-white floating-point values even when the preview clips them.

## Compare images and Git revisions

Right-click the image and choose **Compare…** to open a second file, or choose **Git…** to compare the working file with a revision such as `HEAD` or `HEAD~1`. Git comparisons use the same file path in the selected revision. Git comparisons require a trusted desktop or remote workspace with Git available. For Git LFS files, the viewer needs access to the original LFS objects.

- **Side-by-side and stacked views** keep pan and zoom synchronized. Click an image or its filename tab to adjust its controls.
- **Wipe** reveals the other image as you drag the divider. Press **T** to toggle between images.
- **Heatmap and binary overlay** help locate changes. Adjust the tolerance to ignore small differences. The comparison uses channels enabled in both tabs.
- **Difference (RGBA)** shows the second texel minus the first, channel by channel.

## Navigation

| Action | Control |
| --- | --- |
| Zoom around the pointer | Scroll the mouse wheel |
| Pan | Drag the image |
| Fit or view at actual size | Press **F** or **1** |
| Release a pin | Press **Escape** |
| Show texel boundaries | Enable **Pixel grid** and zoom to 800% or more |
| Move the panel below the image or to the right | Right-click the viewer, Control-click on macOS, or press **Shift+F10** and choose the panel position |

Open **Garnet Texture Viewer: Overview → Format coverage** to check support for a specific texture layout. Some container variants, compression modes and pixel layouts are unsupported. The viewer is read-only.

## Before opening large or unusual files

- DDS supports BC1–BC7, cubemaps, arrays and volumes. KTX and KTX2 support selected uncompressed and compressed layouts. Use **Format coverage** for specific variants.
- JPEG, GIF, WebP and AVIF support depends on the host. Animated and multipage files show one image. OpenEXR opens the first supported color image.
- Each file can be up to 256 MiB. A decoded surface can contain up to 64 megapixels, with a maximum of 32,768 pixels per axis. Available memory may lower these limits. Close unused viewer tabs to release their images.

## Troubleshooting

If a file fails to open, run **Garnet: Show Diagnostics** to see errors and slow operations. Diagnostics stay local and exclude image contents, source paths and credentials.
