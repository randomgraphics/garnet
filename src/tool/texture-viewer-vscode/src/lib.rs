//! One instance per worker. JS borrows buffers only between calls into Wasm.
use dds::{ColorFormat, DataRegion, Decoder, Format, ImageViewMut, PixelInfo, Precision, Size};
use serde_json::{json, Value};
use std::{cell::RefCell, io::Cursor};

#[derive(Default)]
struct State {
    input: Vec<u8>,
    pixels: Vec<u8>,
    info: Vec<u8>,
}
thread_local! {static STATE: RefCell<State> = RefCell::default();}

#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut u8 {
    STATE.with_borrow_mut(|s| {
        s.input.resize(n, 0);
        s.input.as_mut_ptr()
    })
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
    use image::{ImageFormat, ImageReader};
    let format = match kind {
        5 => ImageFormat::Tga,
        6 => ImageFormat::OpenExr,
        7 => ImageFormat::Hdr,
        _ => image::guess_format(data)?,
    };
    let reader = || ImageReader::with_format(Cursor::new(data), format);
    let (w, h) = reader().into_dimensions()?;
    check(Size::new(w, h))?;
    let image = reader().decode()?;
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
        json!({"shape":[w,h,1,1,1,1],"format":format!("{format:?} · {color:?}"),"float":float,"srgb":!matches!(format,ImageFormat::OpenExr|ImageFormat::Hdr)}),
    )
}
