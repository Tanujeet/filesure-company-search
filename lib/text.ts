// Small text helpers. No knowledge of companies or ranking here.

/** Lower-case words: "Tarangini Chemicals (India) Pvt. Ltd." -> [tarangini, chemicals, india, pvt, ltd] */
export function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "") // accents and apostrophes
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Spellings that sound the same in Indian English become the same: Wasundhara / Vasundhara, Zefirus / Zephyrus. */
export function sound(word: string): string {
  return word
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/ee|y/g, "i")
    .replace(/oo/g, "u")
    .replace(/ck|q|c(?!h)/g, "k")
    .replace(/z/g, "s")
    .replace(/([bcdgjkpt])h/g, "$1")
    .replace(/(.)\1+/g, "$1");
}

/**
 * Number of single-letter mistakes between two words (missing, extra, wrong or swapped letters).
 * mode "start": b may continue after a ends, for words still being typed.
 * mode "inside": a may sit anywhere inside b, for part of a company number.
 */
export function mistakes(a: string, b: string, mode: "whole" | "start" | "inside" = "whole"): number {
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => (mode === "inside" ? 0 : j));
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const wrong = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + wrong);
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (swapped) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev;
    prev = row;
  }
  return mode === "whole" ? prev[b.length] : Math.min(...prev);
}

/** How many mistakes we forgive: none in short words, more in long ones. */
export function allowedMistakes(length: number): number {
  if (length < 4) return 0;
  if (length < 6) return 1;
  return length < 9 ? 2 : 3;
}
