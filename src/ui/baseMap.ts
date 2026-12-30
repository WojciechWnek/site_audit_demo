import L from 'leaflet'

/** A Leaflet map with the shared background. onTiles reports whether the background loads. */
export function createBaseMap(container: HTMLElement, options: L.MapOptions, onTiles: (ok: boolean) => void) {
  const map = L.map(container, { zoomControl: false, ...options })
  map.attributionControl.setPrefix(false)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  })
    .on('tileerror', () => onTiles(false))
    .on('tileload', () => onTiles(true))
    .addTo(map)
  const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }))
  resize.observe(container)
  return {
    map,
    destroy() {
      resize.disconnect()
      map.remove()
    },
  }
}

export const pinIcon = (kind: string, glyph: string) =>
  L.divIcon({
    className: 'pin-hit',
    html: `<span class="pin pin-${kind}">${glyph}</span>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  })

export const meIcon = () => L.divIcon({ className: 'me-dot', iconSize: [20, 20] })
