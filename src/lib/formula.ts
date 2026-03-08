const cellRefRegex = /\b([A-Z])([1-9][0-9]{0,2})\b/g;

type ValueGetter = (cellRef: string, visited: Set<string>) => number;

function safeEvalArithmetic(expression: string): number {
  if (!/^[\d+\-*/().\s]+$/.test(expression)) {
    return NaN;
  }
  try {
    const fn = new Function(`return (${expression});`);
    const value = fn();
    return typeof value === "number" && Number.isFinite(value) ? value : NaN;
  } catch {
    return NaN;
  }
}

function evaluateSumFormula(formula: string, getValue: ValueGetter, visited: Set<string>): number {
  const inner = formula.trim().slice(5, -1).trim();
  if (!inner) {
    return 0;
  }
  const refs = inner
    .split(",")
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);
  return refs.reduce((acc, ref) => acc + getValue(ref, visited), 0);
}

export function evaluateFormula(
  raw: string,
  getValue: ValueGetter,
  visited: Set<string> = new Set()
): string {
  const value = raw.trim();
  if (!value.startsWith("=")) {
    return raw;
  }
  const normalized = value.toUpperCase();

  if (normalized.startsWith("=SUM(") && normalized.endsWith(")")) {
    const total = evaluateSumFormula(normalized, getValue, visited);
    return Number.isFinite(total) ? String(total) : "#ERR";
  }

  const expression = normalized.replace(cellRefRegex, (_, col, row) => {
    const ref = `${col}${row}`;
    return String(getValue(ref, visited));
  });
  const arithmetic = safeEvalArithmetic(expression.slice(1));
  return Number.isFinite(arithmetic) ? String(arithmetic) : "#ERR";
}
