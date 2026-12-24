// How wide text is on screen, in pixels. Anything that measures runs again once the web fonts have arrived.
let fonts = $state(0)
document.fonts.ready.then(() => fonts++)
document.fonts.addEventListener('loadingdone', () => fonts++)
const pen = document.createElement('canvas').getContext('2d')!

export function measure(text: string, font: string): number {
  void fonts
  pen.font = font
  return Math.ceil(pen.measureText(text).width)
}
