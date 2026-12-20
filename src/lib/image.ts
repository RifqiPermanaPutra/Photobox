export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => fail(new Error('gambar gagal dimuat'))
    img.src = url
  })
}
