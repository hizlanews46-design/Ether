export type AvroKind = "C" | "V" | "S" | "H" | "B";
interface Tok { k: string; kind: AvroKind; out: string; kar?: string }

const CONSONANTS: ReadonlyArray<readonly [string, string]> = [
  ["kkh", "ক্ষ"], ["ngkh", "ঙ্খ"], ["nggh", "ঙ্ঘ"], ["ngk", "ঙ্ক"], ["ngg", "ঙ্গ"], ["ngm", "ঙ্ম"],
  ["chh", "ছ"], ["gg", "জ্ঞ"], ["kh", "খ"], ["gh", "ঘ"], ["ch", "চ"], ["jh", "ঝ"], ["Th", "ঠ"], ["Dh", "ঢ"],
  ["th", "থ"], ["dh", "ধ"], ["ph", "ফ"], ["bh", "ভ"], ["Sh", "ষ"], ["sh", "শ"], ["Rh", "ঢ়"], ["NG", "ঞ"], ["Ng", "ঙ"],
  ["k", "ক"], ["g", "গ"], ["c", "চ"], ["j", "জ"], ["T", "ট"], ["D", "ড"], ["N", "ণ"], ["t", "ত"], ["d", "দ"],
  ["n", "ন"], ["p", "প"], ["f", "ফ"], ["b", "ব"], ["v", "ভ"], ["m", "ম"], ["z", "য"], ["r", "র"], ["l", "ল"],
  ["S", "শ"], ["s", "স"], ["h", "হ"], ["R", "ড়"], ["y", "য়"], ["Y", "য়"], ["x", "ক্স"], ["q", "ক"],
];

// [key, independent vowel, kar-sign]
const VOWELS: ReadonlyArray<readonly [string, string, string]> = [
  ["rri", "ঋ", "ৃ"], ["oi", "ঐ", "ৈ"], ["OI", "ঐ", "ৈ"], ["ou", "ঔ", "ৌ"], ["OU", "ঔ", "ৌ"],
  ["ii", "ঈ", "ী"], ["uu", "ঊ", "ূ"], ["a", "আ", "া"], ["i", "ই", "ি"], ["I", "ঈ", "ী"],
  ["u", "উ", "ু"], ["U", "ঊ", "ূ"], ["e", "এ", "ে"], ["o", "অ", ""], ["O", "ও", "ো"],
];

const SPECIALS: ReadonlyArray<readonly [string, string]> = [
  ["ng", "ং"], [":", "ঃ"], ["^", "ঁ"], [".", "।"], ["$", "৳"], ["t``", "ৎ"],
];

const DIGITS = "০১২৩৪৫৬৭৮৯";
export const HASANTA = "্";

const raw: Tok[] = [
  ...CONSONANTS.map(([k, out]): Tok => ({ k, kind: "C", out })),
  ...VOWELS.map(([k, out, kar]): Tok => ({ k, kind: "V", out, kar })),
  ...SPECIALS.map(([k, out]): Tok => ({ k, kind: "S", out })),
  { k: ",,", kind: "H", out: HASANTA },
  { k: "``", kind: "B", out: "" },
];
const TOKENS: Tok[] = [...raw].sort((a, b) => b.k.length - a.k.length);

/**
 * Avro-style phonetic transliteration.
 * - consonant + consonant auto-joins with hasanta (juktakkhor): "bondhu" -> বন্ধু
 * - "o" after a consonant is the inherent vowel and breaks a conjunct
 * - ",," forces a hasanta, "``" is a separator
 */
export function avroConvert(input: string): string {
  let out = "";
  let i = 0;
  let afterConsonant = false;
  while (i < input.length) {
    const ch = input.charAt(i);
    if (ch >= "0" && ch <= "9") {
      out += DIGITS.charAt(Number(ch));
      afterConsonant = false;
      i += 1;
      continue;
    }
    const t = TOKENS.find((x) => input.startsWith(x.k, i));
    if (!t) {
      out += ch;
      afterConsonant = false;
      i += 1;
      continue;
    }
    i += t.k.length;
    switch (t.kind) {
      case "C":
        out += (afterConsonant ? HASANTA : "") + t.out;
        afterConsonant = true;
        break;
      case "V":
        out += afterConsonant ? (t.kar ?? "") : t.out;
        afterConsonant = false;
        break;
      case "H":
      case "S":
        out += t.out;
        afterConsonant = false;
        break;
      case "B":
        afterConsonant = false;
        break;
    }
  }
  return out;
}
