// Where everything goes in the Compare drawing. Only numbers in and numbers out, so it can be tested without a browser.

export type Group = 'leftOnly' | 'shared' | 'rightOnly'
/** A name and how wide it is on screen, in pixels. */
export interface Label { id: string; name: string; width: number }
export interface PlacedLabel extends Label { group: Group; x: number; y: number }
/** One curve, from an investor to a company. */
export interface Connection { investorId: string; side: 'left' | 'right'; path: string }
export interface Network {
  width: number
  height: number
  /** False when the curves are squeezed into too little space to follow. The page then uses the compact drawing. */
  readable: boolean
  companies: { left: { x: number; y: number }; right: { x: number; y: number } }
  /** The heading over each group: x is its left edge, middle or right edge, to match the names below it. */
  headings: Record<Group, { x: number; y: number }>
  labels: PlacedLabel[]
  connections: Connection[]
}

const ROW = { leftOnly: 22, shared: 34, rightOnly: 22 }
// A little air after every five names keeps a long list from becoming a grey block.
const FIVES = 9, HEADING = 62, GAP = 12
// The least width a curve needs between a list of names and a company.
const ROOM = 48
const offset = (i: number, row: number) => i * row + Math.floor(i / 5) * (row < 30 ? FIVES : 0)
const tall = (n: number, row: number) => (n ? offset(n - 1, row) + row : 0)

/** An S-shaped curve. Both ends leave horizontally, because the two control points sit halfway across. */
export function curve(x1: number, y1: number, x2: number, y2: number): string {
  const middle = (x1 + x2) / 2
  return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`
}

export function layoutNetwork(width: number, names: Record<Group, Label[]>, company: { left: number; right: number }, headingWidth = 130): Network {
  const widest = (list: Label[]) => Math.max(headingWidth, ...list.map((l) => l.width))
  // The outer lists hug the page edges, the companies stand beside them, and the shared names get the space between.
  const leftEdge = widest(names.leftOnly), rightEdge = width - widest(names.rightOnly)
  // There are four spaces for curves to cross. They are 76 wide where there is room, and share what is left where there isn't.
  const column = Math.max(0, ...names.shared.map((l) => l.width))
  const spare = rightEdge - leftEdge - company.left - company.right - column
  const space = Math.min(76, spare / 4)
  const leftX = spare > 400 ? Math.max(width * 0.21, leftEdge + space) : leftEdge + space
  const rightX = (spare > 400 ? Math.min(width * 0.71 + company.right, rightEdge - space) : rightEdge - space) - company.right
  const middleX = (leftX + company.left + rightX) / 2
  // Shared names differ in length. Their lines run straight to these edges before they bend, so no curve can reach a name.
  const columnLeft = middleX - column / 2 - GAP, columnRight = middleX + column / 2 + GAP
  const rooms = [leftX - leftEdge - 2 * GAP, rightEdge - rightX - company.right - 2 * GAP]
  if (column) rooms.push(columnLeft - leftX - company.left - GAP)
  const height = HEADING + Math.max(260, ...(Object.keys(names) as Group[]).map((g) => tall(names[g].length, ROW[g])))
  const middleY = HEADING + (height - HEADING) / 2

  const anchor: Record<Group, number> = { leftOnly: leftEdge, shared: middleX, rightOnly: rightEdge }
  const start = (g: Group) => middleY - tall(names[g].length, ROW[g]) / 2
  const place = (g: Group, back: number) => names[g].map((l, i): PlacedLabel => ({ ...l, group: g, x: anchor[g] - l.width * back, y: start(g) + offset(i, ROW[g]) + ROW[g] / 2 }))
  const labels = [...place('leftOnly', 1), ...place('shared', 0.5), ...place('rightOnly', 0)]

  // Money goes from the investor to the company, so every curve starts at an investor and ends at a company.
  const connections = labels.flatMap((l): Connection[] => {
    const before = l.x - GAP, after = l.x + l.width + GAP
    if (l.group === 'leftOnly') return [{ investorId: l.id, side: 'left', path: curve(after, l.y, leftX - GAP, middleY) }]
    if (l.group === 'rightOnly') return [{ investorId: l.id, side: 'right', path: curve(before, l.y, rightX + company.right + GAP, middleY) }]
    return [
      { investorId: l.id, side: 'left', path: `M${before} ${l.y}` + curve(columnLeft, l.y, leftX + company.left + GAP, middleY).replace('M', 'L') },
      { investorId: l.id, side: 'right', path: `M${after} ${l.y}` + curve(columnRight, l.y, rightX - GAP, middleY).replace('M', 'L') },
    ]
  })
  const heading = (g: Group) => ({ x: anchor[g], y: names[g].length ? start(g) - HEADING : middleY - HEADING / 2 })
  return {
    width, height, readable: Math.min(...rooms) >= ROOM,
    companies: { left: { x: leftX, y: middleY }, right: { x: rightX, y: middleY } },
    headings: { leftOnly: heading('leftOnly'), shared: heading('shared'), rightOnly: heading('rightOnly') },
    labels, connections,
  }
}
