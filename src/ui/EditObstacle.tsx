import { useEffect, useState } from 'react'
import { deleteObstacle, listPhotos, updateObstacle } from '../data/db'
import { parseCoordinates } from '../domain/coordinates'
import { formatCoords, OBSTACLE_TYPE_LABEL } from '../domain/format'
import { metersToFeet } from '../domain/geo'
import { parseHeightFt } from '../domain/height'
import type { AuditObstacle, ObstacleType, PhotoData } from '../domain/types'
import { PhotoButton, readPhotos } from './PhotoButton'
import { PhotoThumb } from './PhotoThumb'
import { Sheet } from './Sheet'

/** Edits an obstacle added in this audit. onClose gets true when something changed. */
export function EditObstacle({ obstacle, onClose }: { obstacle: AuditObstacle; onClose: (changed: boolean) => void }) {
  const initialHeight = obstacle.heightM === null ? '' : String(Math.round(metersToFeet(obstacle.heightM)))
  const [type, setType] = useState(obstacle.type)
  const [heightFt, setHeightFt] = useState(initialHeight)
  const [coords, setCoords] = useState(formatCoords(obstacle))
  const [note, setNote] = useState(obstacle.note)
  /** null until loaded. Changes are stored with the rest, on save. */
  const [photos, setPhotos] = useState<PhotoData[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const height = parseHeightFt(heightFt)
  const point = parseCoordinates(coords)

  useEffect(() => {
    listPhotos(obstacle.auditId).then(
      (all) => setPhotos(all.filter((p) => p.obstacleId === obstacle.id)),
      (e: unknown) => {
        console.error(e)
        setError('Could not load the photos.')
      },
    )
  }, [obstacle.auditId, obstacle.id])

  const addPhotos = async (files: File[]) => {
    setBusy(true)
    const added = await readPhotos(files, null)
    setPhotos((current) => [...(current ?? []), ...added])
    setBusy(false)
  }

  const run = async (write: () => Promise<unknown>) => {
    try {
      await write()
      onClose(true)
    } catch (e) {
      console.error(e)
      setError('Not saved. Try again.')
    }
  }
  const save = () => {
    if (!height.ok || !point || !photos) return
    // Untouched values keep their full precision instead of the rounded text.
    const heightM = heightFt === initialHeight ? obstacle.heightM : height.heightM
    const at = coords === formatCoords(obstacle) ? { lat: obstacle.lat, lng: obstacle.lng } : point
    void run(() => updateObstacle({ ...obstacle, ...at, type, heightM, note: note.trim() }, photos))
  }

  if (deleting) {
    return (
      <Sheet title="Delete this obstacle?" onClose={() => setDeleting(false)}>
        <p>It and its photos will be deleted. This can't be undone.</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-danger" onClick={() => run(() => deleteObstacle(obstacle.auditId, obstacle.id))}>Delete obstacle</button>
        <button className="btn" onClick={() => setDeleting(false)}>Keep obstacle</button>
      </Sheet>
    )
  }
  return (
    <Sheet title="Edit obstacle" onClose={() => onClose(false)}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save() }}>
        {photos && photos.length > 0 && (
          <div className="thumbs">
            {photos.map((photo, i) => (
              <PhotoThumb
                key={photo.id}
                blob={photo.blob}
                alt={`Photo ${i + 1}`}
                onRemove={() => setPhotos(photos.filter((p) => p.id !== photo.id))}
              />
            ))}
          </div>
        )}
        <div className="pair">
          <PhotoButton label="From library" multiple disabled={busy || !photos} onPick={addPhotos} />
          <PhotoButton label={busy ? 'Adding…' : 'Take photo'} camera disabled={busy || !photos} onPick={addPhotos} />
        </div>
        <label className="field">
          <span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as ObstacleType)}>
            {Object.entries(OBSTACLE_TYPE_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Estimated height, feet</span>
          <input inputMode="decimal" autoComplete="off" value={heightFt} aria-invalid={!height.ok} onChange={(e) => setHeightFt(e.target.value)} />
          {!height.ok && <span className="field-error">Enter a number from 1 to 3000, or leave empty.</span>}
        </label>
        <label className="field">
          <span>Coordinates</span>
          <input autoComplete="off" value={coords} aria-invalid={!point} onChange={(e) => setCoords(e.target.value)} />
          {!point && <span className="field-error">Use latitude, longitude.</span>}
        </label>
        <label className="field">
          <span>Note</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy || !photos || !height.ok || !point}>Save changes</button>
        <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)}>Delete obstacle</button>
      </form>
    </Sheet>
  )
}
