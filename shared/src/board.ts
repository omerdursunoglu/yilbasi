export function adjacent(a: number, b: number, width: number) {
  return (
    Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width)) === 1
  );
}
export function lit(tiles: string[], moves: number[], index: number) {
  return moves.reduce(
    (on, m) => (m === index || adjacent(m, index, 3) ? !on : on),
    tiles[index] === '1',
  );
}
