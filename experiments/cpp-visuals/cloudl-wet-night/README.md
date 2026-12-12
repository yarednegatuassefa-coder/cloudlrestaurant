# Cloud L — wet-night C++ visual proof of concept

This is a standalone, original C++20 procedural scene study inspired by the *technique* of style #503, “Wet streets at night”, from [Peter Gostev's C++ 3D Styles library](https://github.com/petergpt/cpp-3d-styles).

It transfers selected visual mechanisms—rain streaks, dark wet pavement, fragmented gold reflections, teal accent light, a moving headlamp and night-time storefront illumination—to a Cloud L restaurant-frontage concept.

## Important scope

- This is a visual direction study, not Cloud L's official logo, actual premises, menu, food photography or a factual depiction of the business.
- The sign is provisional typography. Replace it with the approved Cloud L logo only after the owner supplies/approves the exact asset and placement.
- No menu items, prices, ingredients, customer claims or operating details are depicted.
- This does not alter the production website, ordering, checkout, ArifPay, order-state logic, databases or customer data.

## Build and render

Requirements: a C++20 compiler and FFmpeg with libx264.

```bash
g++ -std=c++20 -O2 -pipe cloudl_poc.cpp -o cloudl_poc
./cloudl_poc | ffmpeg -y -f image2pipe -vcodec ppm -framerate 24 -i - \
  -an -c:v libx264 -pix_fmt yuv420p -crf 20 -preset veryfast \
  -movflags +faststart cloudl-cinematic-poc.mp4
```

The program renders 144 frames at 640×360 (six seconds, 24 fps). It streams PPM frames to stdout; FFmpeg performs H.264 encoding. Rendering is offline and the resulting video is a static media asset.

## Review status

The source compiled with GCC in the working environment and the six-second H.264 encode was produced and inspected at representative frames. This is an initial stylized proof, not a final brand-approved commercial. Next review should check motion continuity across the entire clip, confirm logo treatment with Cloud L's owner, and test playback on mobile and desktop before any publication.

## Upstream style reference

Style #503 describes a wet urban night scene with a headlamp reflecting in broken gold columns across rain-blackened asphalt, red/teal light accents and rippling puddles. Its recipe specifically emphasizes world-space surface detail, water variation and synchronized light/reflection timing. This proof borrows those principles without copying the upstream C++ source or claiming to reproduce its original film.

The upstream repository identifies its code, style recipes, skill and viewer as MIT-0; original films/soundtracks have separate MIT licensing. This proof is original code. Verify current upstream terms before redistributing any upstream material.
