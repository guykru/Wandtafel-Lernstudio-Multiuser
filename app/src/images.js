// Bilddateien prüfen, verkleinern, hochladen, löschen.
export const MAX_IMAGES = 8;
export const MAX_EDGE = 2000;
export const MAX_BYTES = 20 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

// Der Anfang der Datei muss zur genannten Art passen (Sicherheitsprüfung 12.2026): der Name oder die gemeldete Art allein genügt nicht.
export function imageKind(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes ?? []), at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return "";
}
// Liefert die wirkliche Art ("" = kein Bild); null, wo sich nichts lesen lässt (alte Umgebung): dann gilt wie bisher die gemeldete Art.
export async function realKind(blob) {
  if (typeof blob?.slice !== "function" || typeof blob.arrayBuffer !== "function") return null;
  try { return imageKind(await blob.slice(0, 12).arrayBuffer()); } catch { return ""; }
}

export function checkFiles(files, { maxCount, mediaTypes, maxInputBytes } = {}) {
  const maxBytes = Math.min(MAX_BYTES, Number.isFinite(maxInputBytes) && maxInputBytes > 0 ? maxInputBytes : MAX_BYTES);
  const allowed = Array.isArray(mediaTypes) && mediaTypes.length ? TYPES.filter((t) => mediaTypes.includes(t)) : TYPES;
  const limit = Math.min(MAX_IMAGES, Number.isInteger(maxCount) && maxCount > 0 ? maxCount : MAX_IMAGES);
  const ok = [], problems = [];
  for (const f of Array.from(files ?? [])) {
    if (!allowed.includes(f.type)) problems.push(`«${f.name}» ist kein PNG-, JPEG- oder WebP-Bild.`);
    else if (f.size > maxBytes) problems.push(`«${f.name}» ist grösser als ${Math.round(maxBytes / 1048576)} MB.`);
    else if (ok.length >= limit) { if (!problems.some((p) => p.startsWith("Es sind höchstens"))) problems.push(`Es sind höchstens ${limit} Bilder pro Lektion möglich.`); }
    else ok.push(f);
  }
  return { ok, problems };
}

export function targetSize(w, h) {
  const edge = Math.max(w, h);
  if (edge <= MAX_EDGE) return { w, h, scaled: false };
  const k = MAX_EDGE / edge;
  return { w: Math.round(w * k), h: Math.round(h * k), scaled: true };
}

// Verkleinert grosse Bilder im Browser. Geht bei einem PNG etwas schief, bleibt das Original.
// JPEG und WebP können Aufnahmeort und Gerätedaten (EXIF) tragen: sie werden immer neu gezeichnet, erkannt am Dateianfang, nicht an der
// gemeldeten Art (ein JPEG mit Endung .png, Prüfung 7). Lässt sich ein solches Bild nicht neu zeichnen, wird es abgelehnt statt mit den Daten gespeichert.
const NO_REDRAW = { code: "bad_image", message: "Das Foto liess sich nicht neu zeichnen und wird darum nicht gespeichert (Aufnahmedaten blieben sonst im Bild)." };
export async function shrinkImage(file, doc = globalThis.document) {
  const kind = (await realKind(file)) || file?.type, photo = kind === "image/jpeg" || kind === "image/webp";
  try {
    const bitmap = await globalThis.createImageBitmap(file);
    const t = targetSize(bitmap.width, bitmap.height);
    if (!t.scaled && !photo) { bitmap.close?.(); return file; }
    const c = doc.createElement("canvas"); c.width = t.w; c.height = t.h;
    c.getContext("2d").drawImage(bitmap, 0, 0, t.w, t.h);
    bitmap.close?.();
    const type = kind === "image/png" ? "image/png" : kind === "image/webp" ? "image/webp" : "image/jpeg"; // WebP bleibt WebP (Durchsicht bleibt; wo der Browser das nicht schreibt, entsteht ein PNG)
    const blob = await new Promise((r) => c.toBlob(r, type, 0.9));
    if (!blob && photo) throw NO_REDRAW;
    return blob ?? file;
  } catch { if (photo) throw NO_REDRAW; return file; }
}

export async function uploadImage(assets, blob) {
  if (!assets) throw { code: "no_assets", message: "Bilder speichern ist hier nicht möglich." };
  const kind = await realKind(blob);
  if (kind === "") throw { code: "bad_image", message: "Diese Datei ist kein PNG-, JPEG- oder WebP-Bild." };
  if (kind && kind !== blob.type) blob = new Blob([blob], { type: kind }); // ein echtes Bild mit falscher Endung behält seine wirkliche Art
  try {
    const r = await assets.upload(blob);
    return { assetId: r.id, url: r.url || "/_blob/" + r.id };
  } catch { throw { code: "upload_failed", message: "Das Bild konnte nicht gespeichert werden." }; }
}

export async function deleteImages(assets, ids) {
  if (!assets) return;
  for (const id of new Set(ids ?? [])) { try { await assets.delete(id); } catch { /* bleibt liegen */ } }
}

export const imageUrl = (assetId) => (assetId ? "/_blob/" + assetId : "");
