import { feetToMeters } from './geo'

export type HeightInput = { ok: true; heightM: number | null } | { ok: false }

/** Reads a height typed in feet. Empty is allowed and means "not recorded". */
export function parseHeightFt(input: string): HeightInput {
  const text = input.trim().replace(',', '.')
  if (text === '') return { ok: true, heightM: null }
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false }
  const feet = Number(text)
  return feet >= 1 && feet <= 3000 ? { ok: true, heightM: feetToMeters(feet) } : { ok: false }
}
