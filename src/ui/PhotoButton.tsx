import type { ChangeEvent } from 'react'
import { newId } from '../data/id'
import { readPhotoDate } from '../domain/photoDate'
import type { PhotoData } from '../domain/types'
import { shrinkPhoto } from './shrinkPhoto'

/** Prepares picked files for storage. */
export async function readPhotos(files: readonly File[], gps: PhotoData['gps']): Promise<PhotoData[]> {
  const photos: PhotoData[] = []
  for (const file of files) {
    photos.push({
      id: newId(),
      // Read first: shrinking drops the photo's own data.
      takenAt: (readPhotoDate(await file.arrayBuffer()) ?? new Date()).toISOString(),
      blob: await shrinkPhoto(file),
      gps,
    })
  }
  return photos
}

export function PhotoButton({ label, camera, primary, multiple, disabled, onPick }: {
  label: string
  camera?: boolean
  primary?: boolean
  multiple?: boolean
  disabled: boolean
  onPick: (files: File[]) => void
}) {
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    event.target.value = '' // Lets the same file be picked again.
    if (files.length > 0) onPick(files)
  }
  return (
    <label className={`btn file-btn ${primary ? 'btn-primary' : ''}`}>
      {label}
      <input
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        multiple={multiple}
        disabled={disabled}
        onChange={pick}
      />
    </label>
  )
}
