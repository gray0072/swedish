import { resolveChoice, type Choice, type StudyLanguage } from '../content/schema';

/** The tokens as strings in the study language (a token is Swedish text unless it is a translation). */
export function orderTokenTexts(tokens: Choice[], lang: StudyLanguage): string[] {
  return tokens.map((token) => resolveChoice(token, lang));
}

/** Typographic punctuation folded to its plain form, so “Hej” and "Hej" are the same token. */
export function foldPunctuation(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[‘’‚‛′´`]/g, "'")
    .replace(/[“”„‟«»″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/ /g, ' ');
}

/** What two order tokens are compared by: case-insensitive, typographic punctuation folded. */
export function tokenKey(token: string): string {
  return foldPunctuation(token).trim().toLowerCase();
}

export function sameToken(a: string, b: string): boolean {
  return a === b || tokenKey(a) === tokenKey(b);
}

const startsUpper = (token: string) => {
  const first = [...token][0] ?? '';
  return first !== first.toLowerCase() && first === first.toUpperCase();
};

/**
 * The tokens as the pool shows them. A sentence starts with a capital, which would tell the
 * learner which token goes first; when the first token is the only capitalised one in the pool
 * (so it is not a name or "I"), it is shown in lower case. Grading is case-insensitive, so the
 * lower-cased token is still the right one.
 */
export function displayTokens(tokens: string[], answer: number[]): string[] {
  const capitalised = tokens.filter(startsUpper);
  const firstIndex = answer[0];
  if (capitalised.length !== 1 || firstIndex === undefined) return tokens;
  const first = tokens[firstIndex];
  if (!first || !startsUpper(first)) return tokens;
  // A token that is only capitals ("USA") is an acronym, not a sentence start.
  if (first.length > 1 && first === first.toUpperCase()) return tokens;
  return tokens.map((token, i) => (i === firstIndex ? token.charAt(0).toLowerCase() + token.slice(1) : token));
}
