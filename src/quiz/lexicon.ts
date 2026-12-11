import type { VocabItem } from '@/content/schema';
import { withoutNotes } from '../content/swedishText';

/**
 * Which Swedish words the grader knows, so a typo is told apart from a different word.
 *
 * "Almost" credit (Levenshtein <= 1) is meant for slips of the finger — a missing å, a doubled
 * or dropped letter, two letters swapped. It must never forgive another real word: han/hon,
 * den/det, bar/bär, or `äpplen` for `äpplena` (a different form of the same noun). Two lists
 * decide that:
 *
 * - `CLOSED_CLASS` — pronouns, articles, prepositions, conjunctions, numerals and a few other
 *   small function words. A one-letter change to one of these is always another such word, so
 *   they are never graded "almost".
 * - the lexicon — every word and inflected form of the course vocabulary (registered by the
 *   content loader) plus `COMMON_SHORT_WORDS`. A typed word that is in it, and is not the answer,
 *   is a different word, not a misspelling.
 */
export const CLOSED_CLASS = new Set([
  // pronouns
  'jag', 'du', 'han', 'hon', 'den', 'det', 'vi', 'ni', 'de', 'dom', 'man', 'mig', 'dig', 'sig', 'oss', 'er',
  'honom', 'henne', 'dem', 'min', 'mitt', 'mina', 'din', 'ditt', 'dina', 'sin', 'sitt', 'sina', 'vår', 'vårt',
  'våra', 'ert', 'era', 'hans', 'hennes', 'dess', 'deras', 'vem', 'vad', 'vilken', 'vilket', 'vilka', 'som',
  'denna', 'detta', 'dessa', 'själv', 'allt', 'alla', 'all', 'något', 'någon', 'några', 'ingen',
  'inget', 'inga', 'varje', 'båda', 'annan', 'annat', 'andra',
  // articles
  'en', 'ett',
  // prepositions
  'i', 'på', 'av', 'till', 'från', 'med', 'för', 'om', 'över', 'under', 'vid', 'hos', 'bland', 'mot', 'genom',
  'utan', 'efter', 'före', 'mellan', 'bakom', 'framför', 'inom', 'enligt', 'ur', 'åt', 'per',
  // conjunctions and subjunctions
  'och', 'eller', 'men', 'att', 'att', 'om', 'när', 'då', 'än', 'så', 'fast', 'medan', 'tills', 'eftersom',
  'därför', 'sedan', 'utan', 'både', 'samt', 'ty',
  // adverbs and particles that differ from another word by one letter
  'här', 'där', 'hit', 'dit', 'här', 'hur', 'var', 'vart', 'varför', 'ja', 'nej', 'nu', 'inte', 'ej', 'ju', 'väl',
  'bara', 'också', 'mer', 'mest', 'mycket', 'lite', 'redan', 'ännu', 'alltid', 'aldrig', 'ofta', 'sällan',
  // auxiliaries and the most common verb forms
  'är', 'var', 'varit', 'vara', 'har', 'hade', 'haft', 'ha', 'ska', 'skulle', 'kan', 'kunde', 'vill', 'ville',
  'måste', 'får', 'fick', 'bli', 'blir', 'blev', 'finns', 'göra', 'gör', 'gjorde',
  // numerals
  'noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv', 'tretton',
  'fjorton', 'femton', 'sexton', 'sjutton', 'arton', 'nitton', 'tjugo', 'trettio', 'fyrtio', 'femtio',
  'sextio', 'sjuttio', 'åttio', 'nittio', 'hundra', 'tusen', 'första', 'andra', 'tredje', 'fjärde', 'femte',
]);

/** Frequent short words that one slip of the finger turns into another word (bar/bär, sol/sål). */
const COMMON_SHORT_WORDS = [
  'bar', 'bär', 'bor', 'bo', 'bok', 'bad', 'bil', 'bit', 'bra', 'dag', 'fel', 'fin', 'fot', 'får', 'gå', 'går',
  'gav', 'gul', 'hav', 'hej', 'hel', 'hem', 'hår', 'hus', 'hål', 'hög', 'kul', 'kyl', 'lag', 'lek', 'lär', 'läs',
  'läst', 'mat', 'mil', 'mål', 'mor', 'nät', 'nya', 'ord', 'ont', 'rad', 'rar', 'ren', 'rot', 'röd', 'rök', 'sak',
  'sal', 'sol', 'son', 'sov', 'spår', 'stå', 'står', 'sur', 'syn', 'säg', 'sån', 'tak', 'tal', 'tåg', 'tag',
  'tid', 'tog', 'tro', 'tyst', 'tå', 'vet', 'vik', 'vän', 'väg', 'år', 'öga', 'öra', 'ört', 'ö', 'ton', 'tur',
  'sa', 'mal', 'la', 'lat', 'hall', 'kal', 'kar', 'mas', 'val', 'vag', 'tack', 'hos', 'bön', 'bön', 'sen',
];

const known = new Set<string>(COMMON_SHORT_WORDS);

/** Words of a Swedish text as the lexicon stores them: lower case, no punctuation, no notes. */
function wordsOf(text: string): string[] {
  return withoutNotes(text)
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Registers the words and inflected forms of a vocabulary list; called by the content loader. */
export function registerLexicon(vocab: Iterable<VocabItem>): void {
  for (const item of vocab) {
    for (const w of wordsOf(item.sv)) known.add(w);
    if (item.forms) {
      for (const form of Object.values(item.forms as Record<string, string | undefined>)) {
        if (typeof form === 'string') for (const w of wordsOf(form)) known.add(w);
      }
    }
  }
}

/** Forgets everything registered (tests). */
export function resetLexicon(): void {
  known.clear();
  for (const w of COMMON_SHORT_WORDS) known.add(w);
}

export function isKnownWord(word: string): boolean {
  return known.has(word) || CLOSED_CLASS.has(word);
}

export function isClosedClass(word: string): boolean {
  return CLOSED_CLASS.has(word);
}
