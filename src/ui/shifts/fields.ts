export function units(
  text: string,
  digits: number,
  label = "Valor",
  max = 1e9,
) {
  const raw = text.trim();
  if (!raw) return null;
  const [whole, fraction = ""] = raw.split(/[.,]/);
  const n = Number(whole + fraction.padEnd(digits, "0"));
  if (!/^(?:\d+|\d*[,.]\d+)$/.test(raw) || fraction.length > digits || n > max)
    throw new Error(
      label +
        (digits
          ? " inválido. Use até " +
            digits +
            " casas decimais e evite separadores de milhar."
          : " deve ser um número inteiro válido."),
    );
  return n;
}

export function decimal(value: number | null, digits: number) {
  return value === null ? "" : String(value / 10 ** digits).replace(".", ",");
}

export function localDay(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((v) => String(v).padStart(2, "0"))
    .join("-");
}

export function detailedGain(base: string, extra: string, bonus: string) {
  if (![base, extra, bonus].some((x) => x.trim()))
    return { grossCents: null, grossBreakdown: undefined };
  const grossBreakdown = {
    baseCents: units(base, 2, "Base", 1e12) ?? 0,
    extraCents: units(extra, 2, "Excedentes", 1e12) ?? 0,
    bonusCents: units(bonus, 2, "Adicionais", 1e12) ?? 0,
  };
  const { baseCents, extraCents, bonusCents } = grossBreakdown;
  const grossCents = baseCents + extraCents + bonusCents;
  if (grossCents > 1e12) throw Error("Ganho acima do limite.");
  return { grossCents, grossBreakdown };
}
