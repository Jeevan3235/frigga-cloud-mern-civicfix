import crypto from 'crypto';
import exifr from 'exifr';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { AppError } from '../utils/AppError.js';

const AI_TEXT_SIGNATURES = [
  { pattern: /trainedAlgorithmicMedia/i, label: 'IPTC/C2PA trainedAlgorithmicMedia' },
  { pattern: /compositeWithTrainedAlgorithmicMedia/i, label: 'IPTC/C2PA composite AI media' },
  { pattern: /\bMidjourney\b/i, label: 'Midjourney' },
  { pattern: /\bDALL[·\- ]?E\b/i, label: 'DALL-E' },
  { pattern: /\bStable\s*Diffusion\b/i, label: 'Stable Diffusion' },
  { pattern: /\bAUTOMATIC1111\b/i, label: 'AUTOMATIC1111' },
  { pattern: /\bComfyUI\b/i, label: 'ComfyUI' },
  { pattern: /\bAdobe\s*Firefly\b/i, label: 'Adobe Firefly' },
  { pattern: /\bBing\s*Image\s*Creator\b/i, label: 'Bing Image Creator' },
  { pattern: /\bGoogle\s*Imagen\b/i, label: 'Google Imagen' },
  { pattern: /\bLeonardo\.?Ai\b/i, label: 'Leonardo.Ai' },
  { pattern: /\bNovelAI\b/i, label: 'NovelAI' },
  { pattern: /\bDreamStudio\b/i, label: 'DreamStudio' },
  { pattern: /\bIdeogram\b/i, label: 'Ideogram' },
  { pattern: /Steps:\s*\d+,\s*Sampler:\s*[^,\n]+,\s*CFG scale:/i, label: 'Stable Diffusion generation parameters' }
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function decodeToRgba(buffer, mime) {
  if (mime === 'image/jpeg') {
    const decoded = jpeg.decode(buffer, { useTArray: true, maxMemoryUsageInMB: 128 });
    return { width: decoded.width, height: decoded.height, data: decoded.data };
  }
  if (mime === 'image/png') {
    const decoded = PNG.sync.read(buffer);
    return { width: decoded.width, height: decoded.height, data: decoded.data };
  }
  return null;
}

/**
 * Computes a 64-bit difference hash (dHash) in pure JavaScript (no native .node binaries).
 */
export function computeDHash(buffer, mime) {
  try {
    const img = decodeToRgba(buffer, mime);
    if (!img || img.width < 9 || img.height < 8 || !img.data) {
      return null;
    }

    const w = 9;
    const h = 8;
    const gray = new Float64Array(w * h);

    for (let y = 0; y < h; y++) {
      const srcY = Math.min(img.height - 1, Math.floor(((y + 0.5) * img.height) / h));
      for (let x = 0; x < w; x++) {
        const srcX = Math.min(img.width - 1, Math.floor(((x + 0.5) * img.width) / w));
        const idx = (srcY * img.width + srcX) * 4;
        const r = img.data[idx];
        const g = img.data[idx + 1];
        const b = img.data[idx + 2];
        gray[y * w + x] = 0.299 * r + 0.587 * g + 0.114 * b;
      }
    }

    let bits = 0n;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w - 1; x++) {
        const left = gray[y * w + x];
        const right = gray[y * w + x + 1];
        bits = (bits << 1n) | (left > right ? 1n : 0n);
      }
    }

    return bits.toString(16).padStart(16, '0');
  } catch {
    return null;
  }
}

export function hammingDistanceHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return Number.POSITIVE_INFINITY;
  let xor = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let count = 0;
  while (xor > 0n) {
    count += Number(xor & 1n);
    xor >>= 1n;
  }
  return count;
}

function scanForAiMetadata(buffer, parsedMetadata) {
  const headerSlice = buffer.subarray(0, Math.min(buffer.length, 262144)).toString('latin1');
  const metadataJson = parsedMetadata ? JSON.stringify(parsedMetadata) : '';
  const combined = `${metadataJson}\n${headerSlice}`;

  for (const sig of AI_TEXT_SIGNATURES) {
    if (sig.pattern.test(combined)) {
      return sig.label;
    }
  }

  // Check C2PA JUMBF container paired with generative AI terms
  if (/c2pa|jumb/i.test(headerSlice) && /(generated|artificial|genai|openai|firefly|imagen)/i.test(headerSlice)) {
    return 'C2PA Content Credentials (Generative AI)';
  }

  return null;
}

async function runOptionalSightengineCheck(buffer, mime) {
  const apiUser = process.env.SIGHTENGINE_API_USER;
  const apiSecret = process.env.SIGHTENGINE_API_SECRET;
  if (!apiUser || !apiSecret || apiUser.startsWith('your_')) {
    return { configured: false, score: null };
  }

  try {
    const form = new FormData();
    form.append('models', 'genai');
    form.append('api_user', apiUser);
    form.append('api_secret', apiSecret);
    form.append('media', new Blob([buffer], { type: mime || 'image/jpeg' }), 'upload.jpg');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const response = await fetch('https://api.sightengine.com/1.0/check.json', {
      method: 'POST',
      body: form,
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return { configured: true, score: null };
    }

    const result = await response.json();
    const score = result?.type?.ai_generated;
    return {
      configured: true,
      score: typeof score === 'number' ? Number(score.toFixed(2)) : null
    };
  } catch {
    return { configured: true, score: null };
  }
}

/**
 * Inspects an uploaded image buffer for:
 *  - Explicit AI-generator metadata / C2PA signatures (rejected with 400)
 *  - Optional ML AI-generation score via Sightengine (if configured)
 *  - Camera EXIF presence (Make, Model, DateTimeOriginal, EXIF GPS)
 *  - Exact SHA-256 & 64-bit perceptual dHash for duplicate/reuse detection
 */
export async function analyzeUploadedImage(
  buffer,
  { mime = 'image/jpeg', reportedLat = null, reportedLng = null } = {}
) {
  if (!buffer || buffer.length === 0) {
    throw new AppError('Image buffer is empty.', 400);
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const dhash = computeDHash(buffer, mime);

  let parsed = null;
  let gps = null;

  try {
    parsed = await exifr.parse(buffer, {
      tiff: true,
      exif: true,
      xmp: true,
      iptc: true,
      jfif: false
    });
  } catch {
    parsed = null;
  }

  try {
    gps = await exifr.gps(buffer);
  } catch {
    gps = null;
  }

  const aiSignature = scanForAiMetadata(buffer, parsed);
  if (aiSignature) {
    throw new AppError(
      `Upload rejected: AI-generated image signature detected (${aiSignature}). Please upload a genuine photograph.`,
      400
    );
  }

  const mlResult = await runOptionalSightengineCheck(buffer, mime);
  if (mlResult.score !== null && mlResult.score >= 0.85) {
    throw new AppError(
      `Upload rejected: Automated visual inspection flagged this image as likely AI-generated (${Math.round(
        mlResult.score * 100
      )}% confidence).`,
      400
    );
  }

  const cameraMake = parsed?.Make ? String(parsed.Make).trim() : '';
  const cameraModel = parsed?.Model ? String(parsed.Model).trim() : '';
  const rawDate = parsed?.DateTimeOriginal || parsed?.CreateDate || null;
  const capturedAt = rawDate instanceof Date && !Number.isNaN(rawDate.getTime()) ? rawDate : null;
  const hasCameraExif = Boolean(cameraMake || cameraModel || capturedAt);

  const warnings = [];
  if (!hasCameraExif) {
    warnings.push(
      'No camera EXIF metadata found (could be a screenshot, web download, or stripped AI image). Inspect site authenticity carefully.'
    );
  }

  if (mlResult.score !== null && mlResult.score >= 0.5) {
    warnings.push(
      `Automated AI-image detector flagged moderate probability (${Math.round(
        mlResult.score * 100
      )}%).`
    );
  }

  const exifLatitude = typeof gps?.latitude === 'number' ? Number(gps.latitude.toFixed(6)) : null;
  const exifLongitude =
    typeof gps?.longitude === 'number' ? Number(gps.longitude.toFixed(6)) : null;

  if (
    exifLatitude != null &&
    exifLongitude != null &&
    reportedLat != null &&
    reportedLng != null
  ) {
    const distanceKm = haversineKm(
      exifLatitude,
      exifLongitude,
      Number(reportedLat),
      Number(reportedLng)
    );
    if (distanceKm > 5) {
      warnings.push(
        `Photo embedded GPS (${exifLatitude}, ${exifLongitude}) is ${distanceKm.toFixed(
          1
        )} km away from the pinned complaint location.`
      );
    }
  }

  return {
    sha256,
    dhash,
    status: hasCameraExif ? 'CAMERA_VERIFIED' : 'UNVERIFIED_SOURCE',
    hasCameraExif,
    cameraMake,
    cameraModel,
    capturedAt,
    exifLatitude,
    exifLongitude,
    aiScanResult: mlResult.score !== null ? `ML_SCORE_${mlResult.score}` : 'NO_AI_TAGS_FOUND',
    aiProbability: mlResult.score,
    matchedComplaintId: '',
    warnings
  };
}

function popcountHex(hex) {
  if (!hex) return 0;
  let val = BigInt(`0x${hex}`);
  let count = 0;
  while (val > 0n) {
    count += Number(val & 1n);
    val >>= 1n;
  }
  return count;
}

export function isSameOrNearIdenticalImage(authA, authB, maxHamming = 5) {
  if (!authA || !authB) return false;
  if (authA.sha256 && authB.sha256 && authA.sha256 === authB.sha256) {
    return true;
  }
  if (authA.dhash && authB.dhash) {
    // Ignore degenerate uniform/monotone hashes (e.g. 0x000... or 0xfff...) so smooth photos don't false-positive
    const bitsA = popcountHex(authA.dhash);
    const bitsB = popcountHex(authB.dhash);
    if (bitsA < 6 || bitsA > 58 || bitsB < 6 || bitsB > 58) {
      return false;
    }
    return hammingDistanceHex(authA.dhash, authB.dhash) <= maxHamming;
  }
  return false;
}
