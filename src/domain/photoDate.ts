/**
 * When a JPEG was taken, from its EXIF data. null if it doesn't say.
 * EXIF has no time zone here, so the time is read as local.
 */
export function readPhotoDate(buffer: ArrayBuffer): Date | null {
  try {
    const view = new DataView(buffer)
    if (view.getUint16(0) !== 0xffd8) return null
    for (let at = 2; view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
      const marker = view.getUint8(at + 1)
      if (marker === 0xda) return null // Image data starts; no EXIF before it.
      if (marker === 0xe1 && view.getUint32(at + 4) === 0x45786966) return readTiffDate(view, at + 10)
    }
  } catch (e) {
    // Truncated or malformed data reads out of bounds.
    if (!(e instanceof RangeError)) throw e
  }
  return null
}

function readTiffDate(view: DataView, tiff: number): Date | null {
  const little = view.getUint16(tiff) === 0x4949
  const entry = (dir: number, tag: number) => {
    const count = view.getUint16(dir, little)
    for (let i = 0; i < count; i++) {
      const at = dir + 2 + i * 12
      if (view.getUint16(at, little) === tag) return view.getUint32(at + 8, little)
    }
    return null
  }
  const main = tiff + view.getUint32(tiff + 4, little)
  const exif = entry(main, 0x8769)
  const taken = (exif === null ? null : entry(tiff + exif, 0x9003)) ?? entry(main, 0x0132)
  if (taken === null) return null

  const text = Array.from({ length: 19 }, (_, i) => String.fromCharCode(view.getUint8(tiff + taken + i))).join('')
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(text)
  if (!m) return null
  const [year, month, day, hour, minute, second] = m.slice(1).map(Number) as [number, number, number, number, number, number]
  return year < 1990 || month < 1 ? null : new Date(year, month - 1, day, hour, minute, second)
}
