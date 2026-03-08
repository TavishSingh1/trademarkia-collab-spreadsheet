export const TOTAL_COLUMNS = 26;
export const TOTAL_ROWS = 120;

export function columnLetter(index: number): string {
  return String.fromCharCode("A".charCodeAt(0) + index);
}

export function makeCellKey(row: number, column: number): string {
  return `${columnLetter(column)}${row + 1}`;
}
