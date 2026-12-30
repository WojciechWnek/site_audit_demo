import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { OBSTACLE_TYPE_LABEL } from '../domain/format'
import type { KnownObstacleView } from '../domain/knownObstacles'
import type { AuditObstacle, LatLng } from '../domain/types'
import { createBaseMap, meIcon, pinIcon } from './baseMap'
import type { Fix } from './useGeolocation'

interface Props {
  known: KnownObstacleView[]
  added: AuditObstacle[]
  site: LatLng
  fix: Fix | null
  onSelect: (id: string) => void
}

export function AuditMap({ known, added, site, fix, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const pins = useRef<L.LayerGroup | null>(null)
  const me = useRef<{ dot: L.Marker; halo: L.Circle } | null>(null)
  // Keeps the map on the auditor until they move it or ask for all obstacles.
  const following = useRef(true)
  const select = useRef(onSelect)
  select.current = onSelect
  const [tilesFailed, setTilesFailed] = useState(false)

  const bounds = () => {
    return L.latLngBounds([...known.map((k) => k.obstacle), ...added].map((p) => [p.lat, p.lng]))
  }
  const showAll = () => {
    following.current = false
    const b = bounds()
    if (!b.isValid()) mapRef.current?.setView([site.lat, site.lng], 12)
    else mapRef.current?.fitBounds(b, {
      // Extra room on the right keeps pins clear of the map buttons.
      paddingTopLeft: [32, 32],
      paddingBottomRight: [88, 32],
      maxZoom: 16,
    })
  }

  useEffect(() => {
    const { map, destroy } = createBaseMap(container.current!, {}, (ok) => setTilesFailed(!ok))
    map.setView([site.lat, site.lng], 12)
    mapRef.current = map
    pins.current = L.layerGroup().addTo(map)
    map.on('dragstart', () => (following.current = false))
    return () => {
      destroy()
      mapRef.current = null
      me.current = null
    }
  }, [])

  useEffect(() => {
    const layer = pins.current!
    layer.clearLayers()
    for (const { obstacle, current } of known) {
      const [kind, glyph, state] =
        current?.status === 'present' ? ['present', '✓', 'still there']
        : current?.status === 'gone' ? ['gone', '✕', 'gone']
        : ['known', '', 'reported earlier']
      const label = `${OBSTACLE_TYPE_LABEL[obstacle.type]}, ${state}`
      L.marker([obstacle.lat, obstacle.lng], { icon: pinIcon(kind, glyph), title: label, alt: label })
        .on('click', () => select.current(obstacle.id))
        .addTo(layer)
    }
    for (const obstacle of added) {
      const label = `${OBSTACLE_TYPE_LABEL[obstacle.type]}, new in this audit`
      L.marker([obstacle.lat, obstacle.lng], { icon: pinIcon('new', '+'), title: label, alt: label })
        .on('click', () => select.current(obstacle.id))
        .addTo(layer)
    }
  }, [known, added])

  useEffect(() => {
    const map = mapRef.current!
    if (!fix) {
      me.current?.dot.remove()
      me.current?.halo.remove()
      me.current = null
      return
    }
    const at: L.LatLngTuple = [fix.lat, fix.lng]
    // Not animated: a resize while the screen settles would cut the pan short.
    if (following.current) map.setView(at, me.current ? map.getZoom() : 15, { animate: false })
    if (me.current) {
      me.current.dot.setLatLng(at)
      me.current.halo.setLatLng(at).setRadius(fix.accuracyM)
    } else {
      me.current = {
        halo: L.circle(at, { radius: fix.accuracyM, className: 'me-halo', interactive: false }).addTo(map),
        dot: L.marker(at, {
          icon: meIcon(),
          interactive: false,
          keyboard: false,
        }).addTo(map),
      }
    }
  }, [fix])

  return (
    <div className="map-wrap">
      {tilesFailed && (
        <p className="map-banner" role="status">Map background unavailable. GPS and the list still work.</p>
      )}
      <div ref={container} className="map" />
      <div className="map-tools">
        <button className="map-btn" onClick={showAll}>All</button>
        <button
          className="map-btn"
          disabled={!fix}
          onClick={() => {
            if (!fix) return
            following.current = true
            mapRef.current?.setView([fix.lat, fix.lng], 16)
          }}
        >
          Me
        </button>
      </div>
    </div>
  )
}
