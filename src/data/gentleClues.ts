/**
 * Gentle clues (V, 2026-12-19): MeadowBee is for a Grade 4 speller, so sentences and
 * meanings that touch illness or death are kept out where a gentler choice exists.
 *
 *  - Example sentences that touch illness or death are never shown.
 *  - Dictionary pickers prefer a gentler sense of the same rank; a word whose only
 *    meaning is about illness or death keeps that meaning (she still has to spell it).
 *  - The invented practice sentence never repeats a grim meaning.
 *  - Meanings and histories that drag grim detail into an ordinary word are blanked
 *    by hand, from a private list (data/private/gentle-<year>.json), at upload time.
 */

// Stems, matched at letter boundaries (Unicode-aware, so "illātus" is not "ill").
const GRIM_STEMS = [
  'die', 'dies', 'died', 'dying', 'death', 'dead', 'deceas', 'kill', 'murder', 'slain', 'slay',
  'suicid', 'fatal', 'mortalit', 'funeral', 'burial', 'buried', 'corpse', 'cadaver', 'grave',
  'graves', 'graveyard', 'tomb', 'coffin', 'cremat', 'embalm', 'mourn', 'grief', 'griev',
  'execut(?:ed|ion)', 'massacr', 'slaughter', 'diseas', 'ill', 'illness', 'sick', 'ailment',
  'cancer', 'tumou?r', 'melanom', 'carcinom', 'leukemi', 'infect', 'fever', 'plague', 'pox',
  'rabi', 'virus', 'viral', 'bacteri', 'epidemi', 'pandemi', 'disorders?(?!\\p{L})', 'syndrom', 'symptom',
  'patholog', 'diagnos', 'injur', 'wound', 'bleed', 'blood', 'poison', 'toxi',
  'venom', 'alzheimer', 'dementi', 'seizur', 'paraly', 'inflam', 'lesion', 'surg', 'hospital',
];

// Stems that must match as whole words only (a short stem would catch ordinary words:
// "ill" in "illustrate", "die" in "diet", "grave" in "gravel", "surg" in "surge").
const WHOLE_ONLY = new Set(['die', 'dies', 'died', 'dead', 'ill', 'grave', 'graves', 'pox', 'surg', 'toxi', 'rabi', 'blood']);
const WHOLE = new RegExp(`(?<!\\p{L})(?:${[...WHOLE_ONLY].join('|')})(?!\\p{L})`, 'iu');
const STEMMED = new RegExp(
  `(?<!\\p{L})(?:${GRIM_STEMS.filter((s) => !WHOLE_ONLY.has(s)).join('|')})\\p{L}*`,
  'iu'
);
// Whole-word forms of the short stems that are still grim.
const SHORT_FORMS = /(?<!\p{L})(?:deadly|bloody|bloodshed|bloodstream|surgery|surgeon|surgical|toxic|toxin|toxins|rabies|rabid|smallpox|chickenpox)(?!\p{L})/iu;

/** True when the text mentions illness, injury or death. */
export function touchesIllnessOrDeath(text: string): boolean {
  if (!text) return false;
  return WHOLE.test(text) || STEMMED.test(text) || SHORT_FORMS.test(text);
}

/** Private, hand-made list of fields to blank (data/private/gentle-<year>.json). */
export interface GentleOverridesFile {
  year: number;
  /** Entry ids whose meaning drags illness or death into an ordinary word. */
  blankDefinition: string[];
  /** Entry ids whose word history describes violence or disease. */
  blankWordHistory: string[];
}
