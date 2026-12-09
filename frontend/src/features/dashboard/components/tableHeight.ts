const ROW = 52;
const HEADER = 36;
const MAX_VISIBLE_ROWS = 6;
const EMPTY_HEIGHT = 200;

/** Fixed grid height: fits small lists, scrolls after six rows. */
export function tableHeight(rows: number): number {
  if (rows === 0) return EMPTY_HEIGHT;
  return HEADER + Math.min(rows, MAX_VISIBLE_ROWS) * ROW + 2;
}
