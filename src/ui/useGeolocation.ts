import { useEffect, useState } from 'react'
import type { LatLng } from '../domain/types'

export interface Fix extends LatLng {
  accuracyM: number
}

export type GeoState =
  | { status: 'waiting'; fix: null }
  | { status: 'ok'; fix: Fix }
  | { status: 'denied'; fix: null }
  /** Signal lost: keeps the last position, if there was one. */
  | { status: 'unavailable'; fix: Fix | null }

export function useGeolocation(): GeoState {
  const [state, setState] = useState<GeoState>({ status: 'waiting', fix: null })

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable', fix: null })
      return
    }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) =>
        setState({
          status: 'ok',
          fix: { lat: coords.latitude, lng: coords.longitude, accuracyM: coords.accuracy },
        }),
      (error) =>
        setState((prev) =>
          error.code === error.PERMISSION_DENIED
            ? { status: 'denied', fix: null }
            : { status: 'unavailable', fix: prev.fix },
        ),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [])

  return state
}
