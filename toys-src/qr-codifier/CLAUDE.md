# QR Codulator

Edited in place: `static-assets/tools/qr-codulator/index.html` is the source. The encoder (`qrcode.js`, Kazuhiko Arase's qrcode-generator, MIT) and the reader (`jsQR.min.js`, Apache 2.0, with `LICENSE-jsqr`) are copies of the ones in `toys-src/shared/vendor/`, loaded as ordinary scripts so the tool works opened from disk.

How it fits together (the page's header comment has more):
- Each content type in `TYPES` lists its fields and builds the text that goes in the code. Byte mode is switched to UTF-8; all-digit and upper-case-only payloads use the denser numeric and alphanumeric modes.
- One geometry, path commands in module units, is written out as SVG, drawn through Path2D, and written as PDF and PostScript operators, so every format shows the same shapes. Each colour is one nonzero path, holes anticlockwise.
- After every change jsQR reads the picture back at three sizes; "marginal" means only some of them worked.

Decisions that came from testing with jsQR:
- Eye frames and centres always match. Mixed pairs (a round centre in a square frame) often failed to read, especially at larger sizes, because scanners compare the eye's proportions along its diagonal. The leaf eye's corners are rounded to 0.38 of the side, not a full quarter circle, for the same reason.
- In every style but square, the alignment patterns are drawn whole, as small rings like the eyes; drawn as dots they weren't found.
- A logo clears the modules behind it but never the finders, timing patterns or format information, and turns error correction up to High.

Test: `node tests/smoke.mjs` from here (needs toys-src's `npm install`). It decodes the saved PNG, JPEG, WebP, SVG (rsvg-convert) and PDF (pdftoppm) with ImageMagick and jsQR; the EPS is only checked for structure unless Ghostscript (`gs`) is installed.
