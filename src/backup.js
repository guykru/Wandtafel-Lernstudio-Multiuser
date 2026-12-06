// Bilder in der Sicherung: als Text (Base64) in die Datei und beim Einlesen zurück in den Bildspeicher der App.
import { imageAssetIds } from "./schema.js";
import { imageKind } from "./images.js";

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE = 20 * 1024 * 1024;
export const MAX_TOTAL = 80 * 1024 * 1024; // alle Bilder zusammen: als Base64 rund 107 MiB, Platz für die Lektionen bis zur Einlese-Grenze von 150 MiB (Prüfung 12)

export function toBase64(buffer) {
  const b = new Uint8Array(buffer);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return globalThis.btoa(s);
}
export function fromBase64(text) {
  const s = globalThis.atob(text);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

// fetchBlob(assetId) liefert das Bild. Jedes Bild kommt einmal in die Liste; was sich nicht lesen lässt, wird gezählt.
export async function collectImages(lessons, fetchBlob, maxTotal = MAX_TOTAL) {
  const ids = [...new Set((Array.isArray(lessons) ? lessons : []).flatMap(imageAssetIds))];
  const images = []; let missing = 0, tooBig = 0, total = 0;
  for (const id of ids) {
    try {
      const blob = await fetchBlob(id);
      if (!blob || !TYPES.includes(blob.type)) { missing++; continue; }
      if (blob.size > MAX_IMAGE || total + blob.size > maxTotal) { tooBig++; continue; } // lesbar, aber zu gross für die Datei (Prüfung 12)
      total += blob.size;
      images.push({ id, type: blob.type, data: toBase64(await blob.arrayBuffer()) });
    } catch { missing++; }
  }
  return { images, missing, ...(tooBig ? { tooBig } : {}) };
}

// Lädt Bilder der Sicherung hoch, die es in der App nicht mehr gibt, und gibt eine Sicherung zurück, deren Lektionen auf die neuen Kennungen zeigen.
// known: Zuordnung aus früherem Einlesen (alte Kennung → hochgeladene). Was davon noch im Bildspeicher liegt, wird wiederverwendet.
export async function restoreImages(dump, assets, known = {}) {
  const list = Array.isArray(dump?.images) ? dump.images : [];
  if (!list.length || !Array.isArray(dump.lessons)) return { dump, restored: 0, failed: 0, uploaded: [] };
  const needed = new Set(dump.lessons.flatMap(imageAssetIds));
  const usable = list.filter((x) => x && typeof x === "object" && needed.has(x.id) && TYPES.includes(x.type) && typeof x.data === "string" && /^[A-Za-z0-9+/]+=*$/.test(x.data) && x.data.length <= MAX_IMAGE * 1.4);
  if (!assets) return { dump, restored: 0, failed: usable.length, uploaded: [] };
  let have = new Set();
  try { have = new Set(((await assets.list())?.assets ?? []).map((a) => a.id)); } catch { /* dann wird alles neu hochgeladen */ }
  const moved = new Map(); let failed = 0, total = 0;
  const uploaded = [];
  for (const x of usable) {
    if (have.has(x.id) || moved.has(x.id)) continue;
    if (typeof known?.[x.id] === "string" && have.has(known[x.id])) { moved.set(x.id, known[x.id]); continue; }
    // Nur echte Bilder der genannten Art, zusammen höchstens so viel, wie eine Sicherung trägt (Sicherheitsprüfung 12.2026)
    try { const bytes = fromBase64(x.data), kind = imageKind(bytes); if (!kind || total + bytes.length > MAX_TOTAL) { failed++; continue; } total += bytes.length; const id = (await assets.upload(new Blob([bytes], { type: kind }))).id; moved.set(x.id, id); uploaded.push(id); } catch { failed++; }
  }
  if (!moved.size) return { dump, restored: 0, failed, uploaded: [] };
  const lessons = dump.lessons.map((l) => (l && Array.isArray(l.steps) && l.steps.some((st) => moved.has(st?.image?.assetId))
    ? { ...l, steps: l.steps.map((st) => (moved.has(st?.image?.assetId) ? { ...st, image: { ...st.image, assetId: moved.get(st.image.assetId) } } : st)) } : l));
  return { dump: { ...dump, lessons }, restored: uploaded.length, failed, uploaded, moved: Object.fromEntries(moved) };
}

// Sicherung zusammenstellen und dem Browser zum Speichern übergeben. Liefert, was drin ist (für die Meldung).
export async function saveBackup({ store, downloads, fetchBlob, today }) {
  if (!downloads) throw { code: "no_downloads" };
  const dump = await store.exportAll();
  const pics = await collectImages(dump.lessons, fetchBlob);
  dump.images = pics.images;
  await downloads.save({ filename: `wandtafel-sicherung-${today()}.json`, data: JSON.stringify(dump, null, 1) });
  return { lessons: dump.lessons.length, images: pics.images.length, missing: pics.missing, tooBig: pics.tooBig ?? 0, ids: dump.lessons.map((l) => l?.id) };
}
// Die Meldung dazu, Satz für Satz (jeder lässt sich für sich übersetzen).
// want: Lektionen, die in der Datei sein müssen (vor dem Löschen); fehlt eine, steht das zuoberst.
export const backupSentences = (r, want = []) => [((n) => (n ? `Achtung: ${n === 1 ? "1 Lektion fehlt" : `${n} Lektionen fehlen`} in der Sicherung.` : ""))(want.filter((id) => !(r.ids ?? []).includes(id)).length),
  `Sicherung mit ${r.lessons} ${r.lessons === 1 ? "Lektion" : "Lektionen"}${r.images ? ` und ${r.images === 1 ? "1 Bild" : `${r.images} Bildern`}` : ""} übergeben.`,
  r.missing ? `${r.missing === 1 ? "1 Bild liess sich nicht lesen und fehlt" : `${r.missing} Bilder liessen sich nicht lesen und fehlen`} in der Datei.` : "",
  r.tooBig ? `${r.tooBig === 1 ? "1 Bild war zu gross für die Sicherung und fehlt" : `${r.tooBig} Bilder waren zu gross für die Sicherung und fehlen`} in der Datei.` : ""].filter(Boolean);
