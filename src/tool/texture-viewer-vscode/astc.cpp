#include "astcenc.h"
#include <cstdlib>

// One block-depth slab at a time. The caller supplies a complete compressed
// slab and copies only the requested Z plane out of the Wasm instance.
extern "C" int unpack(const uint8_t * data, unsigned bytes, float * result, unsigned width, unsigned height, unsigned x, unsigned y, unsigned z, int hdr) {
    if (!z || z > 6) return -1;
    astcenc_config config {};
    auto           error = astcenc_config_init(hdr ? ASTCENC_PRF_HDR : ASTCENC_PRF_LDR, x, y, z, 0, ASTCENC_FLG_DECOMPRESS_ONLY, &config);
    if (error != ASTCENC_SUCCESS) return error;
    astcenc_context * context = nullptr;
    error                     = astcenc_context_alloc(&config, 1, &context);
    if (error != ASTCENC_SUCCESS) return error;
    void * planes[6] {};
    for (unsigned i = 0; i < z; ++i) planes[i] = result + 4 * width * height * i;
    astcenc_image   image {width, height, z, ASTCENC_TYPE_F32, planes};
    astcenc_swizzle swizzle {ASTCENC_SWZ_R, ASTCENC_SWZ_G, ASTCENC_SWZ_B, ASTCENC_SWZ_A};
    error = astcenc_decompress_image(context, data, bytes, &image, &swizzle, 0);
    astcenc_context_free(context);
    return error;
}
