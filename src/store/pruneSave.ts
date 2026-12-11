import {
  getAchievements,
  getAllQuestionIds,
  getBuilding,
  getDialogue,
  getHistoryCards,
  getLesson,
} from '@/content/registry';
import type { SaveFile } from './persist';

/**
 * Vocabulary ids that were renamed: a generated question id ends with its item's id
 * (`<lesson>/gen-sv2n-alfabete`), so a rename would orphan the SRS progress of its questions.
 * Add a line here whenever a vocab `id` of a released lesson changes.
 */
export const RENAMED_VOCAB_IDS: ReadonlyArray<{ lesson: string; from: string; to: string }> = [
  { lesson: 'sfi-a/alphabet', from: 'alfabete', to: 'alfabet' },
];

/** The current id of a question whose vocabulary item was renamed (the id itself when it was not). */
export function currentQuestionId(id: string): string {
  for (const { lesson, from, to } of RENAMED_VOCAB_IDS) {
    if (id.startsWith(`${lesson}/gen-`) && id.endsWith(`-${from}`)) return `${id.slice(0, -from.length)}${to}`;
  }
  return id;
}

/**
 * Drops every id the current content no longer knows — lessons, SRS items, buildings,
 * history cards, dialogues and achievements. Content ids change when lessons are renamed, moved or
 * removed; a save keeps the old ids forever otherwise, and they would inflate counts
 * (achievements, review deck size) while pointing at nothing. Run on every save that
 * enters the store: localStorage, an imported file, a cloud copy.
 */
export function pruneUnknownIds(save: SaveFile): SaveFile {
  const questionIds = getAllQuestionIds();
  const historyIds = new Set(getHistoryCards().map((c) => c.id));

  const lessons: SaveFile['lessons'] = {};
  for (const [id, progress] of Object.entries(save.lessons)) {
    if (!getLesson(id)) continue;
    lessons[id] = {
      ...progress,
      lastRunQuestionIds: (progress.lastRunQuestionIds ?? []).map(currentQuestionId).filter((q) => questionIds.has(q)),
    };
  }

  const items: SaveFile['items'] = {};
  for (const [oldId, item] of Object.entries(save.items)) {
    const id = currentQuestionId(oldId);
    if (!questionIds.has(id)) continue;
    // An old and a new id of one question (a cloud copy next to a local save): keep the one seen last.
    const other = items[id];
    if (!other || (item.lastSeenAt ?? '') > (other.lastSeenAt ?? '')) items[id] = item;
  }

  const buildings: SaveFile['city']['buildings'] = {};
  for (const [id, building] of Object.entries(save.city.buildings)) {
    if (getBuilding(id)) buildings[id] = building;
  }

  const achievementIds = new Set(getAchievements().map((a) => a.id));
  const unlocked: SaveFile['achievements']['unlocked'] = {};
  for (const [id, entry] of Object.entries(save.achievements.unlocked)) {
    if (achievementIds.has(id)) unlocked[id] = entry;
  }

  return {
    ...save,
    lessons,
    items,
    city: { ...save.city, buildings },
    historyRead: save.historyRead.filter((id) => historyIds.has(id)),
    dialoguesRead: save.dialoguesRead.filter((id) => Boolean(getDialogue(id))),
    achievements: { ...save.achievements, unlocked },
  };
}
