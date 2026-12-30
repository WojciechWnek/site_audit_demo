import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { distanceM } from '../domain/geo'
import type { LatLng } from '../domain/types'
import { createBaseMap, meIcon, pinIcon } from './baseMap'

interface Props {
  /** Pin position. A new object recenters the map. */
  target: LatLng
  me: LatLng | null
  others: readonly LatLng[]
  onMove: (point: LatLng) => void
}

/** The pin stays in the middle and the map moves under it, so a thumb never covers the spot. */
export function PinMap({ target, me, others, onMove }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const overlay = useRef<L.LayerGroup | null>(null)
  const move = useRef(onMove)
  move.current = onMove
  const [tilesFailed, setTilesFailed] = useState(false)

  useEffect(() => {
    const { map, destroy } = createBaseMap(
      container.current!,
      // Zoom around the pin, so zooming never shifts it.
      { touchZoom: 'center', scrollWheelZoom: 'center', doubleClickZoom: 'center' },
      (ok) => setTilesFailed(!ok),
    )
    map.setView([target.lat, target.lng], 17)
    mapRef.current = map
    overlay.current = L.layerGroup().addTo(map)

    // Only moves made by the person count as adjusting the pin.
    let byHand = false
    map.on('dragstart', () => (byHand = true))
    const onKey = (e: KeyboardEvent) => {
      if (e.key.startsWith('Arrow')) byHand = true
    }
    container.current!.addEventListener('keydown', onKey, true)
    map.on('moveend', () => {
      if (!byHand) return
      byHand = false
      const { lat, lng } = map.getCenter().wrap()
      move.current({ lat, lng })
    })
    return () => {
      destroy()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current!
    if (distanceM(map.getCenter(), target) > 0.5) map.setView([target.lat, target.lng], map.getZoom(), { animate: false })
  }, [target])

  useEffect(() => {
    const layer = overlay.current!
    layer.clearLayers()
    for (const p of others) L.marker([p.lat, p.lng], { icon: pinIcon('known', ''), interactive: false, keyboard: false }).addTo(layer)
    if (!me) return
    L.marker([me.lat, me.lng], { icon: meIcon(), interactive: false, keyboard: false }).addTo(layer)
  }, [me?.lat, me?.lng, others])

  return (
    <div className="map-wrap">
      {tilesFailed && <p className="map-banner" role="status">Map background unavailable. Enter coordinates instead.</p>}
      <div className="pin-stage">
        <div ref={container} className="map" />
        <svg className="center-pin" viewBox="0 0 40 52" aria-hidden="true">
          <path d="M20 51C20 51 37 31 37 18A17 17 0 1 0 3 18C3 31 20 51 20 51Z" fill="#643aed" stroke="#fff" strokeWidth="3" />
          <circle cx="20" cy="18" r="5" fill="#fff" />
        </svg>
        <div className="map-tools">
          <button className="map-btn" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>+</button>
          <button className="map-btn" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>−</button>
        </div>
      </div>
    </div>
  )
}
