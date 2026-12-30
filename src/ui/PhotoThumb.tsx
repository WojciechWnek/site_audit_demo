import { useEffect, useState } from 'react'

export function PhotoThumb({ blob, alt, onRemove }: { blob: Blob; alt: string; onRemove?: () => void }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return (
    <div className="thumb">
      {url && <img src={url} alt={alt} />}
      {onRemove && <button type="button" aria-label={`Remove ${alt}`} onClick={onRemove}>✕</button>}
    </div>
  )
}
