import { expect, it } from 'vitest'
import { readPhotoDate } from './photoDate'

/** A minimal JPEG whose EXIF block holds DateTimeOriginal. */
function jpeg(date: string, little: boolean): ArrayBuffer {
  const view = new DataView(new ArrayBuffer(100))
  const ascii = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  view.setUint16(0, 0xffd8)
  view.setUint16(2, 0xffe1)
  view.setUint16(4, 90)
  ascii(6, 'Exif')
  const tiff = 12
  ascii(tiff, little ? 'II' : 'MM')
  view.setUint16(tiff + 2, 42, little)
  view.setUint32(tiff + 4, 8, little)
  const entry = (dir: number, tag: number, value: number) => {
    view.setUint16(tiff + dir, 1, little)
    view.setUint16(tiff + dir + 2, tag, little)
    view.setUint32(tiff + dir + 10, value, little)
  }
  entry(8, 0x8769, 30)
  entry(30, 0x9003, 50)
  ascii(tiff + 50, date)
  return view.buffer
}

it.each([true, false])('reads the time a photo was taken (little endian: %s)', (little) =>
  expect(readPhotoDate(jpeg('2026:12:30 07:15:42', little))).toEqual(new Date(2026, 11, 30, 7, 15, 42)))

it('returns null without a usable date', () => {
  expect(readPhotoDate(jpeg('0000:00:00 00:00:00', true))).toBeNull()
  expect(readPhotoDate(jpeg('2026:12:30 07:15:42', true).slice(0, 40))).toBeNull()
  expect(readPhotoDate(new ArrayBuffer(0))).toBeNull()
  expect(readPhotoDate(new TextEncoder().encode('not a photo').buffer)).toBeNull()
})
