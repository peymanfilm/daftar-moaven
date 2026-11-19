const MAX_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;
const MAX_ENTRIES = 100;

export function assertSafeAssignmentWorkbook(buffer: ArrayBuffer): ArrayBuffer {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const invalid = () => { throw new Error("ساختار فایل اکسل پشتیبانی نمی‌شود؛ قالب جدید را دریافت و اطلاعات را به آن منتقل کنید."); };
  if (bytes.length < 22) return invalid();
  let end = bytes.length - 22;
  const minimum = Math.max(0, bytes.length - 65557);
  while (end >= minimum && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < minimum || end + 22 + view.getUint16(end + 20, true) !== bytes.length) return invalid();
  const count = view.getUint16(end + 10, true);
  const centralSize = view.getUint32(end + 12, true);
  const centralStart = view.getUint32(end + 16, true);
  if (view.getUint16(end + 4, true) !== 0 || view.getUint16(end + 6, true) !== 0 || view.getUint16(end + 8, true) !== count || !count || count > MAX_ENTRIES || centralStart + centralSize !== end) return invalid();
  let cursor = centralStart;
  let total = 0;
  const offsets = new Set<number>();
  const patches: { offset: number; central: number; crc: number; compressed: number; uncompressed: number }[] = [];
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50) return invalid();
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressed = view.getUint32(cursor + 20, true);
    const uncompressed = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const local = view.getUint32(cursor + 42, true);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (!nameLength || next > end || flags & 0x2041 || (method !== 0 && method !== 8) || (method === 8 && !uncompressed) || (method === 0 && compressed !== uncompressed) || offsets.has(local) || local + 30 > centralStart || view.getUint32(local, true) !== 0x04034b50) return invalid();
    offsets.add(local);
    const localNameLength = view.getUint16(local + 26, true);
    const localExtraLength = view.getUint16(local + 28, true);
    const localData = local + 30 + localNameLength + localExtraLength;
    const localCompressed = view.getUint32(local + 18, true);
    const localUncompressed = view.getUint32(local + 22, true);
    if (flags !== view.getUint16(local + 6, true) || method !== view.getUint16(local + 8, true) || localNameLength !== nameLength || localData + compressed > centralStart) return invalid();
    if (flags & 8) {
      if ((localCompressed !== 0 && localCompressed !== compressed) || (localUncompressed !== 0 && localUncompressed !== uncompressed)) return invalid();
      let descriptor = localData + compressed;
      if (descriptor + 12 > centralStart) return invalid();
      if (view.getUint32(descriptor, true) === 0x08074b50) descriptor += 4;
      if (descriptor + 12 > centralStart || view.getUint32(descriptor, true) !== view.getUint32(cursor + 16, true) || view.getUint32(descriptor + 4, true) !== compressed || view.getUint32(descriptor + 8, true) !== uncompressed) return invalid();
      patches.push({ offset: local, central: cursor, crc: view.getUint32(cursor + 16, true), compressed, uncompressed });
    } else if (compressed !== localCompressed || uncompressed !== localUncompressed) return invalid();
    for (let nameIndex = 0; nameIndex < nameLength; nameIndex++) if (bytes[local + 30 + nameIndex] !== bytes[cursor + 46 + nameIndex]) return invalid();
    total += uncompressed;
    if (total > MAX_UNCOMPRESSED_BYTES) throw new Error("حجم بازشده فایل اکسل بیش از حد مجاز است؛ اطلاعات را به چند فایل کوچک‌تر تقسیم کنید.");
    cursor = next;
  }
  if (cursor !== end) return invalid();
  if (!patches.length) return buffer;
  const normalized = buffer.slice(0);
  const normalizedView = new DataView(normalized);
  for (const patch of patches) {
    normalizedView.setUint16(patch.offset + 6, normalizedView.getUint16(patch.offset + 6, true) & ~8, true);
    normalizedView.setUint16(patch.central + 8, normalizedView.getUint16(patch.central + 8, true) & ~8, true);
    normalizedView.setUint32(patch.offset + 14, patch.crc, true);
    normalizedView.setUint32(patch.offset + 18, patch.compressed, true);
    normalizedView.setUint32(patch.offset + 22, patch.uncompressed, true);
  }
  return normalized;
}
