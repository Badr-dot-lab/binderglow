# BinderGlow: local OCR module

This module runs the Tesseract LSTM OCR engine in a browser Web Worker. It extracts text from a photo, not a card identity, grade or authenticity assessment. The card search suggestions must be reviewed by the user. The included English model may misread small text, unusual fonts, glare, non-Latin or non-English languages. Manual search remains available. No photo is transmitted to the server or third-party OCR service; a user-confirmed text query may be submitted to BinderGlow's normal catalog endpoint.

## Integration

Place the authored `public/ocr/cardvestra-ocr.mjs` at same-origin `/ocr/cardvestra-ocr.mjs`. It lazy-imports `/ocr/tesseract.esm.min.js`, loads `/ocr/worker.min.js` with `workerBlobURL:false`, passes `/ocr/tesseract-core-lstm.wasm.js` as explicit local engine, and loads `/ocr/eng.traineddata.gz`. The chosen core embeds WASM; no separate binary needed.

```js
const { recognizeCardPhoto } = await import('/ocr/cardvestra-ocr.mjs');
const controller = new AbortController(); // Abort old request when photo or route changes.
const result = await recognizeCardPhoto(file, {
  signal: controller.signal,
  onProgress: ({status, progress}) => updateProgress(status, progress),
});
// result = {text, confidence, suggestions}; confidence describes OCR, not card matching.
// Only write an empty/unmodified search field; show suggestions and let user review.
scanQuery.value ||= result.suggestions[0] ?? '';
ocrStatus.textContent = result.text ? `Erkannter Text: ${result.text.slice(0,320)}. Bitte prüfen.` : 'Kein Text erkannt. Suche manuell.';
```

Photo processing checks supported raster MIME, maximum 10 MiB input, maximum 40 million decoded pixels, downsizes to 2048 longest dimension, and provides a 90-second default OCR deadline. The module uses only same-origin resources, cleans up normal workers, and accepts an abort signal. A timeout/failure must leave the manual search usable. Do not promise that OCR identifies exact printings. Always display text with `textContent` rather than `innerHTML`.

## Serving static assets

All four third-party dependencies were fetched from the npm registry (tarball SHA512 checked), then independently fetched from the following pinned URLs and compared byte-for-byte via SHA256 (`HTTP 200`, 2026-12-24). Do not use moving `latest` URLs or allow arbitrary destination paths. Cloudflare R2 or Static Assets are appropriate; do not compile these uncompressed binaries into the Worker bundle. Static Assets allow up to 25 MiB per file.

| Served path after `/ocr/` | Bytes | Pinned upstream | SHA-256 |
|---|---:|---|---|
| `tesseract.esm.min.js` | 63220 | `https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js` | `da6267cfe5036ae718a59eece3b5744a4655b0b8faa9f16259362b783d74c9bb` |
| `worker.min.js` | 111162 | `https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js` | `38645599043239c0eb6db08a6504a92dcdc292200535f3e9339cd77c4443b842` |
| `tesseract-core-lstm.wasm.js` | 3954181 | `https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js` | `775a35df6f2ae100e02609443e6bd5cafcd07983dd6175454ca4a432a7730687` |
| `eng.traineddata.gz` | 2952873 | `https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz` | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` |

Use R2 cache keys distinct from user-uploaded objects, with exact allowlist, expected size+SHA256 before serving/storing, and no user-accessible arbitrary write. Requests for the assets are public GET only. JS MIME `text/javascript; charset=utf-8`, language data MIME `application/gzip` with **no** `Content-Encoding` header (Tesseract decompresses it itself). Return `X-Content-Type-Options: nosniff`, same-origin cacheable resources; use versioned paths or revalidation when changing dependency bytes.

Main page CSP: `script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'`. For the actual `worker.min.js` response, apply `default-src 'self';script-src 'self' 'wasm-unsafe-eval';worker-src 'self';connect-src 'self' data:;object-src 'none';base-uri 'none'`. The exception for `data:` is required to accommodate Emscripten's local compiled bytes; does not open a network host. No `unsafe-eval`, external JS origins or broad network permissiveness needed.

## Validation

- Exact pinned npm artifacts SHA512 verified; direct CDN GET hashes match npm bytes.
- `node --check cardvestra-ocr.mjs` and suggestion extraction tests pass. `node test-core.cjs` executes the exact pinned embedded WebAssembly core + pinned LSTM model locally in Node. This produced both expected fixture text fields with 94% OCR confidence, confirming engine/model compatibility; browser integration validation still remains.
- `synthetic-ocr-test.png` is a synthetic illustration for OCR testing, not a collectible or actual card. Installed native Tesseract CLI with PSM 11 correctly read `VESPER KNIGHT` and `GK23-457`. The fixture intentionally has no real catalog match.
- The headless browser test script `test.py` includes CSP and a no-external-requests assertion; it could not launch in this read-only cloud environment because `/usr/bin/chromium` points to an absent Chrome binary. Browser WebAssembly end-to-end testing is pending in the managed Site preview. Do not represent that validation as complete until verified.
- In Site preview, upload the test image through the scanner input, wait for OCR, check that `VESPER KNIGHT` appears as editable query and both name and code appear in the full recognised text. Confirm no request transmits photo bytes, no external browser asset domains are requested, and manual search works after OCR failure/timeout. Test replacing one photo quickly with another and leaving the scanner during recognition. A synthetic name should not magically return a real catalog card.

## Licenses and attribution

The BinderGlow helper is authored application code. Unchanged dependencies are distributed under their own respective licenses and should be accompanied by the license files in `licenses/`, including pinned native submodule license texts and Emscripten 3.1.38 license. A complete effective compiler/runtime link inventory is not published by upstream, as described below.

- Tesseract.js 6.0.1: Apache-2.0, source https://github.com/naptha/tesseract.js/tree/v6.0.1; bundled JS third-party notices shipped in npm package are retained.
- Tesseract.js-core 6.0.0: Apache-2.0, source https://github.com/naptha/tesseract.js-core/tree/v6.0.0.
- @tesseract.js-data/eng 1.0.0: npm package metadata says MIT; model repository https://github.com/naptha/tessdata is Apache-2.0 and uses integerized LSTM data from https://github.com/tesseract-ocr/tessdata_best (Apache-2.0). Both included upstream Apache license texts.
- Core contains native permissively licensed libraries; upstream discussion https://github.com/naptha/tesseract.js-core/issues/44 documents missing complete release-specific attribution inventory. Review applicable licenses and notices before redistribution.

Sources: https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md , https://developers.cloudflare.com/workers/platform/limits/ .
