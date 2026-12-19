//! Bounded streaming decode for non-interlaced RGBA16 PNGs. The PNG crate
//! validates the stream and inflates IDAT. Only the unfilter step is custom.
use super::{check, json, Result, Size, Value};
use ::png::{chunk, Decoded, StreamingDecoder, UnfilterRegion};

pub(super) struct Stream {
    decoder: StreamingDecoder,
    region: UnfilterRegion,
    rows: Vec<u8>,
    w: u32,
    h: u32,
    stride: usize,
    pos: usize,
    written: usize,
}

pub(super) enum Step {
    Pending,
    Unsupported,
    Done(Value),
}

pub(super) fn decode(data: &[u8], out: &mut Vec<u8>) -> Result<Option<Value>> {
    // Reject other layouts before constructing a second, general PNG reader.
    if data.get(24..29) != Some(&[16, 6, 0, 0, 0]) {
        return Ok(None);
    }
    match Stream::new().feed(data, out)? {
        Step::Pending => Err("Truncated PNG".into()),
        Step::Unsupported => Ok(None),
        Step::Done(meta) => Ok(Some(meta)),
    }
}

impl Stream {
    pub(super) fn new() -> Self {
        let mut decoder = StreamingDecoder::new();
        decoder.set_ignore_text_chunk(true);
        decoder.set_ignore_iccp_chunk(true);
        decoder.set_ignore_adler32(false);
        Self {
            decoder,
            region: UnfilterRegion::default(),
            rows: Vec::new(),
            w: 0,
            h: 0,
            stride: 0,
            pos: 0,
            written: 0,
        }
    }
    pub(super) fn feed(&mut self, mut data: &[u8], out: &mut Vec<u8>) -> Result<Step> {
        while !data.is_empty() {
            let (n, step) = self
                .decoder
                .update(data, Some(&mut self.region.as_buf(&mut self.rows)))?;
            data = &data[n..];
            match step {
                Decoded::ChunkComplete(chunk::IHDR) => {
                    let info = self.decoder.info().ok_or("Missing PNG dimensions")?;
                    (self.w, self.h) = (info.width, info.height);
                    if info.color_type != ::png::ColorType::Rgba
                        || info.bit_depth != ::png::BitDepth::Sixteen
                        || info.interlaced
                    {
                        return Ok(Step::Unsupported);
                    }
                    check(Size::new(self.w, self.h))?;
                    self.stride = self.w as usize * 8;
                    // Allow room for the deflate history, a partial row and new data.
                    self.rows.resize(2 * self.stride + 65536, 0);
                }
                Decoded::ChunkBegin(_, chunk::acTL) => return Ok(Step::Unsupported),
                Decoded::ChunkBegin(_, chunk::IDAT) if self.written == 0 => {
                    if self.stride == 0 {
                        return Err("Missing PNG header".into());
                    }
                    out.resize(self.stride * self.h as usize, 0);
                }
                Decoded::ImageData | Decoded::ImageDataFlushed => {
                    while self.region.filled - self.pos > self.stride {
                        let (before, rest) = out.split_at_mut(self.written);
                        let dst = rest.get_mut(..self.stride).ok_or("Excess PNG image data")?;
                        let above = before.rchunks_exact(self.stride).next();
                        unfilter(&self.rows[self.pos..self.pos + self.stride + 1], dst, above)?;
                        self.written += self.stride;
                        self.pos += self.stride + 1;
                    }
                    if self.rows.len() - self.region.filled < 8192 {
                        // Preserve deflate's lookback window and incomplete row.
                        let shift = self.pos.min(self.region.available);
                        self.rows.copy_within(shift..self.region.filled, 0);
                        self.region.filled -= shift;
                        self.region.available -= shift;
                        self.pos -= shift;
                    }
                }
                Decoded::ChunkComplete(chunk::IEND) => {
                    if self.written == 0
                        || self.written != out.len()
                        || self.pos != self.region.filled
                    {
                        return Err("Incomplete PNG surface".into());
                    }
                    if !data.is_empty() {
                        return Err("Trailing PNG data".into());
                    }
                    return Ok(Step::Done(json!({
                        "shape":[self.w,self.h,1,1,1,1],"format":"Png · Rgba16",
                        "u16":true,"float":false,"srgb":true
                    })));
                }
                _ => {}
            }
        }
        Ok(Step::Pending)
    }
}

fn unfilter(row: &[u8], dst: &mut [u8], above: Option<&[u8]>) -> Result<()> {
    // PNG filters operate on bytes independently. Swapping each input
    // pair before reconstruction keeps all predictor lanes little-endian.
    match (row[0], above) {
        (0, _) | (2, None) => reconstruct::<0>(&row[1..], dst, &[]),
        (1, _) | (4, None) => reconstruct::<1>(&row[1..], dst, &[]),
        (2, Some(up)) => reconstruct::<2>(&row[1..], dst, up),
        (3, up) => reconstruct::<3>(&row[1..], dst, up.unwrap_or_default()),
        (4, Some(up)) => paeth(&row[1..], dst, up),
        _ => return Err("Invalid PNG filter".into()),
    }
    Ok(())
}
fn reconstruct<const FILTER: u8>(src: &[u8], dst: &mut [u8], up: &[u8]) {
    let mut left = [0u8; 8];
    let mut corner = [0u8; 8];
    for (i, pixel) in dst.chunks_exact_mut(8).enumerate() {
        for c in 0..8 {
            let a = left[c];
            let b = up.get(i * 8 + c).copied().unwrap_or(0);
            let pred = match FILTER {
                0 => 0,
                1 => a,
                2 => b,
                3 => ((a as u16 + b as u16) / 2) as u8,
                _ => {
                    let da = b as i16 - corner[c] as i16;
                    let db = a as i16 - corner[c] as i16;
                    let dc = (da + db).abs();
                    // Independent selects permit branch-free scalar Wasm even
                    // on unpredictable residuals. Strict comparisons keep ties.
                    let best = if da.abs() > db.abs() { b } else { a };
                    if dc < da.abs().min(db.abs()) {
                        corner[c]
                    } else {
                        best
                    }
                }
            };
            corner[c] = b;
            left[c] = src[i * 8 + (c ^ 1)].wrapping_add(pred);
            pixel[c] = left[c];
        }
    }
}

#[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
fn paeth(src: &[u8], dst: &mut [u8], up: &[u8]) {
    reconstruct::<4>(src, dst, up);
}

#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
fn paeth(src: &[u8], dst: &mut [u8], up: &[u8]) {
    use core::arch::wasm32::*;
    // Each pixel depends on the previous pixel. Process its eight independent
    // byte lanes together, widening for signed distances up to 510.
    let mut a = i16x8_splat(0);
    let mut c = a;
    for ((residual, prev), dest) in src
        .as_chunks::<8>()
        .0
        .iter()
        .zip(up.as_chunks::<8>().0)
        .zip(dst.as_chunks_mut::<8>().0)
    {
        let b = u16x8_extend_low_u8x16(u64x2(u64::from_le_bytes(*prev), 0));
        let da = i16x8_sub(b, c);
        let db = i16x8_sub(a, c);
        let dc = i16x8_abs(i16x8_add(da, db));
        let pa = i16x8_abs(da);
        let pb = i16x8_abs(db);
        // PNG breaks ties in left, above, upper-left order.
        let pred = v128_bitselect(b, c, i16x8_le(pb, dc));
        let pred = v128_bitselect(a, pred, i16x8_le(pa, i16x8_min(pb, dc)));
        let bytes = u64x2(u64::from_le_bytes(*residual), 0);
        let delta =
            i8x16_shuffle::<1, 0, 3, 2, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13, 14, 15>(bytes, bytes);
        let value = i8x16_add(delta, u8x16_narrow_i16x8(pred, pred));
        *dest = u64x2_extract_lane::<0>(value).to_le_bytes();
        a = u16x8_extend_low_u8x16(value);
        c = b;
    }
}
