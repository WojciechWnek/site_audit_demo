import { useEffect, useMemo, useRef, useState } from 'react'
import { addObstacle, deleteDraft, mergeDraft, saveDraft } from '../data/db'
import { parseCoordinates } from '../domain/coordinates'
import { findNearby, type Nearby } from '../domain/duplicates'
import { formatCoords, formatDate, formatDistance, formatTime, OBSTACLE_TYPE_LABEL } from '../domain/format'
import { distanceM, metersToFeet } from '../domain/geo'
import { parseHeightFt } from '../domain/height'
import type { DraftStep, LatLng, Obstacle, ObstacleDraft, ObstacleType, PhotoData } from '../domain/types'
import { PhotoButton, readPhotos } from './PhotoButton'
import { PhotoThumb } from './PhotoThumb'
import { PinMap } from './PinMap'
import { ScreenHead } from './ScreenHead'
import { Sheet } from './Sheet'
import type { GeoState } from './useGeolocation'

export interface DuplicateCandidate extends Obstacle {
  /** Reported before this audit, as opposed to added in it. */
  known: boolean
}

interface Props {
  initial: ObstacleDraft
  geo: GeoState
  candidates: DuplicateCandidate[]
  duplicateRadiusM: number
  /** Where the pin starts when there is no GPS. */
  fallback: LatLng
  onClose: (message: string | null) => void
}

const STEPS: DraftStep[] = ['photo', 'pin', 'type', 'details']
const TITLES: Record<DraftStep, string> = {
  photo: 'Take a photo',
  pin: 'Place the pin',
  type: 'What is it?',
  details: 'Height and note',
}

export const emptyDraft = (auditId: string): ObstacleDraft => ({
  auditId, step: 'photo', photos: [], pin: null, pinAdjusted: false, type: null, heightFt: '', note: '',
})

export function AddObstacle({ initial, geo, candidates, duplicateRadiusM, fallback, onClose }: Props) {
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [nearby, setNearby] = useState<Nearby<DuplicateCandidate>[]>([])
  const closed = useRef(false)
  const geoRef = useRef(geo)
  geoRef.current = geo
  const patch = (change: Partial<ObstacleDraft>) => setDraft((d) => ({ ...d, ...change }))

  useEffect(() => {
    if (closed.current) return
    saveDraft(draft).catch((e: unknown) => {
      console.error(e)
      setError('Not saved on this device. Storage may be full.')
    })
  }, [draft])

  /** Runs the final write. The draft is gone afterwards, so nothing may save it again. */
  const finish = async (write: () => Promise<unknown>, message: string | null) => {
    if (closed.current) return
    closed.current = true
    setBusy(true)
    try {
      await write()
      onClose(message)
    } catch (e) {
      console.error(e)
      closed.current = false
      setBusy(false)
      setError('Not saved. Try again.')
    }
  }

  const addPhotos = async (files: File[]) => {
    setBusy(true)
    const { status, fix } = geoRef.current
    const added = await readPhotos(files, status === 'ok' ? fix : null)
    setDraft((d) => ({ ...d, photos: [...d.photos, ...added] }))
    setBusy(false)
  }

  const photoGps = draft.photos.findLast((p) => p.gps)?.gps ?? null
  const origin: LatLng | null = geo.fix ?? photoGps

  const goToPin = () => patch({ step: 'pin', pin: draft.pin ?? origin ?? fallback })

  // GPS can arrive after this step opened. Until the pin is placed by hand, it
  // belongs where the auditor is, not at the site.
  const { step, pin, pinAdjusted } = draft
  useEffect(() => {
    if (step !== 'pin' || pinAdjusted || !geo.fix || !pin) return
    if (distanceM(pin, geo.fix) > 30) patch({ pin: { lat: geo.fix.lat, lng: geo.fix.lng } })
  }, [step, pin, pinAdjusted, geo.fix])

  const confirmPin = () => {
    const matches = findNearby(draft.pin!, candidates, duplicateRadiusM)
    if (matches.length > 0) setNearby(matches)
    else patch({ step: 'type' })
  }

  const height = parseHeightFt(draft.heightFt)
  const save = () => {
    if (!height.ok || !draft.pin || !draft.type) return
    void finish(
      () =>
        addObstacle(
          { auditId: draft.auditId, ...draft.pin!, type: draft.type!, heightM: height.heightM, note: draft.note.trim() },
          draft.photos,
        ),
      'Obstacle saved',
    )
  }

  const index = STEPS.indexOf(draft.step)
  const back = () => {
    setError(null)
    if (index > 0) patch({ step: STEPS[index - 1]! })
    else if (draft.photos.length > 0) setLeaving(true)
    else void finish(() => deleteDraft(draft.auditId), null)
  }

  return (
    <main className="audit">
      <ScreenHead
        title={TITLES[draft.step]}
        subtitle={`New obstacle, step ${index + 1} of ${STEPS.length}`}
        busy={busy}
        onBack={back}
      >
        <button className="btn btn-small" disabled={busy} onClick={() => setLeaving(true)}>Cancel</button>
      </ScreenHead>
      <div className="steps" aria-hidden="true">
        {STEPS.map((s, i) => <span key={s} className={i <= index ? 'step-done' : undefined} />)}
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {draft.step === 'photo' && (
        <>
          <div className="step-body">
            <p className="notice notice-flat"><strong>Parked?</strong> Only add obstacles when the car is stopped.</p>
            {draft.photos.length > 0 ? (
              <>
                <div className="thumbs">
                  {draft.photos.map((photo, i) => (
                    <PhotoThumb
                      key={photo.id}
                      blob={photo.blob}
                      alt={`Photo ${i + 1}`}
                      onRemove={() => patch({ photos: draft.photos.filter((p) => p.id !== photo.id) })}
                    />
                  ))}
                </div>
                <p className="muted">{photoInfo(draft.photos.at(-1)!)}</p>
              </>
            ) : (
              <p>Take a photo that shows the whole obstacle.</p>
            )}
          </div>
          <footer className="audit-foot stack">
            {draft.photos.length === 0 && (
              <button className="btn btn-quiet" disabled={busy} onClick={goToPin}>Continue without a photo</button>
            )}
            <div className="pair">
              <PhotoButton label="From library" multiple disabled={busy} onPick={addPhotos} />
              {draft.photos.length > 0
                ? <PhotoButton label="Another photo" camera disabled={busy} onPick={addPhotos} />
                : <PhotoButton label={busy ? 'Saving…' : 'Take photo'} camera primary disabled={busy} onPick={addPhotos} />}
            </div>
            {draft.photos.length > 0 && (
              <button className="btn btn-primary" disabled={busy} onClick={goToPin}>{busy ? 'Saving…' : 'Next'}</button>
            )}
          </footer>
        </>
      )}

      {draft.step === 'pin' && draft.pin && (
        <>
          <PinMap
            target={draft.pin}
            me={origin}
            others={candidates}
            onMove={(pin) => patch({ pin, pinAdjusted: true })}
          />
          <PinPanel
            pin={draft.pin}
            adjusted={draft.pinAdjusted}
            origin={origin}
            onCoordinates={(pin) => patch({ pin, pinAdjusted: true })}
            onConfirm={confirmPin}
          />
        </>
      )}

      {draft.step === 'type' && (
        <div className="step-body types">
          {(Object.keys(OBSTACLE_TYPE_LABEL) as ObstacleType[]).map((type) => (
            <button
              key={type}
              className="btn btn-type"
              aria-pressed={draft.type === type}
              onClick={() => patch({ type, step: 'details' })}
            >
              {OBSTACLE_TYPE_LABEL[type]}
            </button>
          ))}
        </div>
      )}

      {draft.step === 'details' && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
          <div className="step-body">
            <label className="field">
              <span>Estimated height, feet</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                value={draft.heightFt}
                aria-invalid={!height.ok}
                aria-describedby="height-help"
                onChange={(e) => patch({ heightFt: e.target.value })}
              />
              <span id="height-help" className={height.ok ? 'muted' : 'field-error'}>
                {!height.ok ? 'Enter a number from 1 to 3000.'
                  : height.heightM === null ? 'Leave empty if you can’t tell.'
                  : `About ${Math.round(height.heightM)} m, estimated`}
              </span>
            </label>
            <label className="field">
              <span>Note (optional)</span>
              <textarea rows={3} value={draft.note} onChange={(e) => patch({ note: e.target.value })} />
            </label>
          </div>
          <footer className="audit-foot">
            <button className="btn btn-primary" disabled={busy || !height.ok}>Save obstacle</button>
          </footer>
        </form>
      )}

      {nearby.length > 0 && (
        <Sheet title="Same obstacle?" onClose={() => setNearby([])}>
          <p>{nearby.length === 1 ? 'This one is' : 'These are'} already recorded near your pin.</p>
          {nearby.slice(0, 3).map(({ item, distanceM: d }) => (
            <button
              key={item.id}
              className="btn btn-match"
              disabled={busy}
              onClick={() =>
                finish(
                  () => mergeDraft(draft.auditId, item.id, draft.photos, item.known),
                  item.known ? 'Marked still there' : 'Photos added to the existing obstacle',
                )
              }
            >
              <span>Yes, {OBSTACLE_TYPE_LABEL[item.type].toLowerCase()}</span>
              <span className="muted">
                {formatDistance(d)} from pin, {item.known ? `reported ${formatDate(item.reportedAt)}` : 'added today'}
              </span>
            </button>
          ))}
          <button className="btn btn-match" disabled={busy} onClick={() => { setNearby([]); patch({ step: 'type' }) }}>
            No, it's new
          </button>
        </Sheet>
      )}

      {leaving && (
        <Sheet title="Discard this obstacle?" onClose={() => setLeaving(false)}>
          <p>Its photos and details will be deleted.</p>
          <button className="btn btn-danger" disabled={busy} onClick={() => finish(() => deleteDraft(draft.auditId), null)}>Discard</button>
          <button className="btn" onClick={() => setLeaving(false)}>Keep editing</button>
        </Sheet>
      )}
    </main>
  )
}

function photoInfo({ gps, takenAt }: PhotoData): string {
  return `Last photo: ${formatDate(takenAt)}, ${formatTime(takenAt)}, ${gps ? `GPS ±${Math.round(metersToFeet(gps.accuracyM))} ft` : 'no GPS'}`
}

function PinPanel({ pin, adjusted, origin, onCoordinates, onConfirm }: {
  pin: LatLng
  adjusted: boolean
  origin: LatLng | null
  onCoordinates: (pin: LatLng) => void
  onConfirm: () => void
}) {
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const parsed = useMemo(() => parseCoordinates(text), [text])
  const away = origin ? distanceM(origin, pin) : null

  return (
    <footer className="audit-foot stack">
      <p className="pin-info">
        <strong>{formatCoords(pin)}</strong>
        {away !== null && <span className={away > 3000 ? 'field-error' : 'muted'}>{formatDistance(away)} from you{away > 3000 ? ', check the pin' : ''}</span>}
      </p>
      {!adjusted && <p>Drag the map until the pin is on the obstacle.</p>}
      <button className="btn" onClick={() => setTyping(true)}>Enter coordinates</button>
      <button className="btn btn-primary" disabled={!adjusted} onClick={onConfirm}>Set pin here</button>
      {typing && (
        <Sheet title="Enter coordinates" onClose={() => setTyping(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (!parsed) return
              onCoordinates(parsed)
              setTyping(false)
            }}
          >
            <label className="field">
              <span>Coordinates of the obstacle</span>
              <input autoFocus autoComplete="off" autoCapitalize="off" placeholder="38.5287, -98.6351" value={text} onChange={(e) => setText(e.target.value)} />
              <span className="muted">{text && !parsed ? 'Not recognized yet. Use latitude, longitude.' : 'Paste them as copied from Google Maps.'}</span>
            </label>
            <button className="btn btn-primary" disabled={!parsed}>Move pin here</button>
          </form>
        </Sheet>
      )}
    </footer>
  )
}
