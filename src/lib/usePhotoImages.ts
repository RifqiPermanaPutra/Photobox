import { useEffect, useState } from 'react'
import { useBooth } from './booth'
import { loadImage } from './image'
import type { PhotoSource } from './strip'

/** Memuat foto tiap slot menjadi gambar siap pakai. Slot tanpa foto berisi pasangan kosong. */
export function usePhotoImages(): PhotoSource[] {
  const { shared, photos } = useBooth()
  const key = shared.slots
    .map((id) => {
      const pair = id ? photos[id] : undefined
      return `${pair?.A?.url ?? ''},${pair?.B?.url ?? ''}`
    })
    .join('|')
  const [images, setImages] = useState<PhotoSource[]>(() => shared.slots.map(() => null))
  useEffect(() => {
    let alive = true
    const load = (url: string) => (url ? loadImage(url).catch(() => undefined) : undefined)
    void Promise.all(
      key.split('|').map(async (pair) => {
        const [A, B] = await Promise.all(pair.split(',').map(load))
        return { A, B }
      }),
    ).then((list) => {
      if (alive) setImages(list)
    })
    return () => {
      alive = false
    }
  }, [key])
  return images
}
