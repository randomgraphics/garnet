//! One instance per worker. JS borrows buffers only between calls into Wasm.
use dds::{ColorFormat, DataRegion, Decoder, Format, ImageViewMut, PixelInfo, Precision, Size};
use serde_json::{json, Value};
use std::{cell::RefCell, io::Cursor};

#[derive(Default)]
struct State {
    input: Vec<u8>,
    pixels: Vec<u8>,
    info: Vec<u8>,
    stream: Option<png::Stream>,
}
thread_local! {static STATE: RefCell<State> = RefCell::default();}

#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut u8 {
    STATE.with_borrow_mut(|s| {
        s.stream = None;
        s.input.resize(n, 0);
        s.input.as_mut_ptr()
    })
}
/// Feed the next compressed chunk from the reusable reserve() buffer.
/// Returns 0 for more data, 1 on completion, -1 to retry via image::PngDecoder,
/// or -2 for a malformed stream. Calls can grow memory and invalidate JS views.
#[no_mangle]
pub extern "C" fn png_push(len: usize, last: u32) -> i32 {
    STATE.with_borrow_mut(|s| {
        let Some(data) = s.input.get(..len) else {
            return -2;
        };
        let mut stream = s.stream.take().unwrap_or_else(png::Stream::new);
        match stream.feed(data, &mut s.pixels) {
            Ok(png::Step::Pending) if last == 0 => {
                s.stream = Some(stream);
                0
            }
            Ok(png::Step::Done(meta)) if last != 0 => {
                s.info = meta.to_string().into_bytes();
                1
            }
            Ok(png::Step::Unsupported) => -1,
            _ => -2,
        }
    })
}

#[no_mangle]
pub extern "C" fn png_info_len() -> usize {
    STATE.with_borrow(|s| s.info.len())
}

#[no_mangle]
pub extern "C" fn pixels() -> *const u8 {
    STATE.with_borrow(|s| s.pixels.as_ptr())
}
#[no_mangle]
pub extern "C" fn info() -> *const u8 {
    STATE.with_borrow(|s| s.info.as_ptr())
}

#[no_mangle]
pub extern "C" fn read(kind: u32, mip: u8, layer: usize, face: usize, slice: u32) -> usize {
    STATE.with_borrow_mut(|s| {
        let result = match kind {
            1 => dds_surface(&s.input, &mut s.pixels, mip, layer, face, slice),
            2..=4 => ktx::read(&s.input, &mut s.pixels, kind, mip, layer, face, slice),
            _ => image_surface(&s.input, &mut s.pixels, kind),
        };
        s.info = result
            .unwrap_or_else(|e| json!({"error":e.to_string()}))
            .to_string()
            .into_bytes();
        s.info.len()
    })
}
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
mod ktx;
mod png;

fn check(size: Size) -> Result<()> {
    if size.is_empty()
        || size.width > 32768
        || size.height > 32768
        || size.pixels() > 4096 * 4096 * 4
    {
        return Err("Invalid dimensions or surface exceeds 64 megapixels".into());
    }
    Ok(())
}

fn decode(data: &[u8], out: &mut Vec<u8>, size: Size, f: Format) -> Result<Value> {
    check(size)?;
    let float = f.precision() != Precision::U8
        || matches!(f, Format::R10G10B10A2_UNORM)
        || format!("{f:?}").contains("SNORM");
    let color = if float {
        ColorFormat::RGBA_F32
    } else {
        ColorFormat::RGBA_U8
    };
    if PixelInfo::from(f)
        .surface_bytes(size)
        .ok_or("Invalid surface")?
        > data.len() as u64
    {
        return Err("Truncated texture".into());
    }
    out.resize(size.pixels() as usize * if float { 16 } else { 4 }, 0);
    let view = ImageViewMut::new(out, size, color).ok_or("Invalid image buffer")?;
    dds::decode(&mut &data[..], view, f, &Default::default())?;
    Ok(json!({"format":format!("{f:?}"),"float":float}))
}

fn dds_surface(
    data: &[u8],
    out: &mut Vec<u8>,
    mip: u8,
    layer: usize,
    face: usize,
    slice: u32,
) -> Result<Value> {
    let dec = Decoder::new(data)?;
    let layout = dec.layout();
    let levels = dec.header().mipmap_count().get();
    let size = dec.main_size();
    let format = dec.format();
    let faces = if layout.is_cube_map() { 6 } else { 1 };
    let count = layout.texture_array().map_or(1, |a| a.len());
    if count == 0 || count % faces != 0 {
        return Err("Incomplete DDS cube or empty array".into());
    }
    let depth = layout.volume().map_or(1, |v| v.main().depth());
    let surface = if let Some(v) = layout.volume() {
        v.get(mip).and_then(|l| l.get_depth_slice(slice))
    } else {
        layout
            .texture()
            .or_else(|| layout.texture_array()?.get(layer * faces + face))
            .and_then(|t| t.get(mip))
    }
    .ok_or("Invalid DDS surface")?;
    let payload = dec.into_reader();
    if surface.data_end() > payload.len() as u64 {
        return Err("Truncated DDS surface".into());
    }
    let mut meta = decode(
        &payload[surface.data_offset() as usize..surface.data_end() as usize],
        out,
        surface.size(),
        format,
    )?;
    let srgb = data.get(84..88) == Some(b"DX10")
        && matches!(data.get(128), Some(29 | 72 | 75 | 78 | 91 | 93 | 99));
    meta["srgb"] = json!(srgb);
    meta["shape"] = json!([size.width, size.height, depth, levels, count / faces, faces]);
    Ok(meta)
}

fn image_surface(data: &[u8], out: &mut Vec<u8>, kind: u32) -> Result<Value> {
    use image::{ImageDecoder, ImageFormat, ImageReader};
    if kind == 9 {
        let decoder = jxl_oxide::integration::JxlDecoder::new(Cursor::new(data))?;
        let (w, h) = decoder.dimensions();
        check(Size::new(w, h))?;
        return unpack(
            image::DynamicImage::from_decoder(decoder)?,
            out,
            "JPEG XL",
            true,
        );
    }
    let format = match kind {
        5 => ImageFormat::Tga,
        6 => ImageFormat::OpenExr,
        7 => ImageFormat::Hdr,
        _ => image::guess_format(data)?,
    };
    let reader = || ImageReader::with_format(Cursor::new(data), format);
    if format == ImageFormat::Png {
        if let Some(meta) = png::decode(data, out)? {
            return Ok(meta);
        }
        let decoder = reader().into_decoder()?;
        let (w, h) = decoder.dimensions();
        check(Size::new(w, h))?;
        let color = decoder.color_type();
        if color.bits_per_pixel() == 16 * u16::from(color.channel_count()) {
            // ImageDecoder converts PNG's big-endian samples to native Wasm u16.
            // Decode straight into the final surface to avoid two full float buffers.
            let stride = usize::from(color.bytes_per_pixel());
            let count = w as usize * h as usize;
            out.resize(count * 8, 0);
            decoder.read_image(&mut out[..count * stride])?;
            if stride != 8 {
                // Expand in reverse so writes never overwrite unread input.
                for i in (0..count).rev() {
                    let src = &out[i * stride..][..stride];
                    let rgba = match src {
                        &[l, m] => [l, m, l, m, l, m, 255, 255],
                        &[l, m, a, b] => [l, m, l, m, l, m, a, b],
                        &[r, s, g, t, b, u] => [r, s, g, t, b, u, 255, 255],
                        _ => return Err("Invalid PNG channel layout".into()),
                    };
                    out[i * 8..][..8].copy_from_slice(&rgba);
                }
            }
            return Ok(json!({
                "shape":[w,h,1,1,1,1], "format":format!("Png · {color:?}"),
                "u16":true, "float":false, "srgb":true
            }));
        }
        return unpack(
            image::DynamicImage::from_decoder(decoder)?,
            out,
            "Png",
            true,
        );
    }
    let (w, h) = reader().into_dimensions()?;
    check(Size::new(w, h))?;
    unpack(
        reader().decode()?,
        out,
        &format!("{format:?}"),
        !matches!(format, ImageFormat::OpenExr | ImageFormat::Hdr),
    )
}
fn unpack(
    image: image::DynamicImage,
    out: &mut Vec<u8>,
    format: &str,
    srgb: bool,
) -> Result<Value> {
    let (w, h) = (image.width(), image.height());
    let color = image.color();
    let float = color.bits_per_pixel() > 8 * color.channel_count() as u16;
    if float {
        let values = image.into_rgba32f().into_raw();
        out.clear();
        out.extend(values.iter().flat_map(|f| f.to_le_bytes()));
    } else {
        *out = image.into_rgba8().into_raw()
    }
    Ok(
        json!({"shape":[w,h,1,1,1,1],"format":format!("{format} · {color:?}"),"float":float,"srgb":srgb}),
    )
}

// Decode a single bounded block surface selected by a container or raw view.
#[no_mangle]
pub extern "C" fn blocks(code: u32, w: u32, h: u32) -> usize {
    STATE.with_borrow_mut(|s| {
        let result = block_surface(code, Size::new(w, h), &s.input, &mut s.pixels);
        s.info = result
            .unwrap_or_else(|e| json!({"error":e.to_string()}))
            .to_string()
            .into_bytes();
        s.info.len()
    })
}

fn block_surface(code: u32, size: Size, data: &[u8], out: &mut Vec<u8>) -> Result<Value> {
    use texture2ddecoder as tex;
    check(size)?;
    let decoder = match code {
        0 => tex::decode_etc1,
        147 | 148 => tex::decode_etc2_rgb,
        149 | 150 => tex::decode_etc2_rgba1,
        151 | 152 => tex::decode_etc2_rgba8,
        153 => tex::decode_eacr,
        154 => tex::decode_eacr_signed,
        155 => tex::decode_eacrg,
        156 => tex::decode_eacrg_signed,
        201 => tex::decode_pvrtc_2bpp,
        202 => tex::decode_pvrtc_4bpp,
        203 => tex::decode_atc_rgb4,
        204 => tex::decode_atc_rgba8,
        _ => {
            return decode(
                data,
                out,
                size,
                match code {
                    122 => Format::R11G11B10_FLOAT,
                    123 => Format::R9G9B9E5_SHAREDEXP,
                    205 => Format::BC2_UNORM_PREMULTIPLIED_ALPHA,
                    206 => Format::BC3_UNORM_PREMULTIPLIED_ALPHA,
                    207 => Format::R10G10B10_XR_BIAS_A2_UNORM,
                    208 => Format::R8G8_B8G8_UNORM,
                    209 => Format::G8R8_G8B8_UNORM,
                    _ => ktx::format(code)?,
                },
            )
        }
    };
    let mut buf = vec![0; size.pixels() as usize];
    decoder(data, size.width as usize, size.height as usize, &mut buf)?;
    out.clear();
    out.extend(buf.iter().flat_map(|p| {
        let [b, g, r, a] = p.to_le_bytes();
        [r, g, b, a]
    }));
    Ok(json!({"float":false}))
}
