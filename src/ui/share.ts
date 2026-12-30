/** Opens the share sheet, where iOS offers "Save Image". Resolves to false if sharing files isn't possible. */
export async function sharePhotos(files: File[]): Promise<boolean> {
  if (!navigator.canShare?.({ files })) return false
  try {
    await navigator.share({ files })
    return true
  } catch (e) {
    // Closing the sheet is a choice, not a failure.
    return e instanceof DOMException && e.name === 'AbortError'
  }
}

export function downloadFiles(files: File[]) {
  for (const file of files) {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}
