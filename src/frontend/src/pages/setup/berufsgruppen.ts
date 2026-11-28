// ---------------------------------------------------------------------------
// Berufsgruppen-Konfiguration
// ---------------------------------------------------------------------------

export const BERUFSGRUPPEN = [
  { emoji: '💻', label: 'IT / Entwicklung',        wert: 'IT-Freelancer',        kammer: null },
  { emoji: '🎨', label: 'Design / Grafik',          wert: 'Designer/in',          kammer: null },
  { emoji: '✍️', label: 'Text / Journalismus',      wert: 'Journalist/in',        kammer: null },
  { emoji: '📊', label: 'Beratung / Coaching',      wert: 'Berater/in',           kammer: null },
  { emoji: '📣', label: 'Marketing / PR',           wert: 'Marketing-Freelancer', kammer: null },
  { emoji: '🔤', label: 'Übersetzung',              wert: 'Übersetzer/in',        kammer: null },
  { emoji: '⚖️', label: 'Rechtsanwalt/-anwältin',  wert: 'Rechtsanwältin',       kammer: 'Rechtsanwaltskammer' },
  { emoji: '🧮', label: 'Steuerberater/in',         wert: 'Steuerberaterin',      kammer: 'Steuerberaterkammer' },
  { emoji: '🏛️', label: 'Architekt/in',            wert: 'Architektin',          kammer: 'Architektenkammer' },
  { emoji: '🩺', label: 'Arzt / Ärztin',            wert: 'Ärztin',              kammer: 'Ärztekammer' },
  { emoji: '🔧', label: 'Handwerk / Gewerbe',       wert: 'Gewerbetreibende/r',   kammer: null },
  { emoji: '…',  label: 'Sonstiges',                wert: '',                     kammer: null },
] as const

export type Berufsgruppe = typeof BERUFSGRUPPEN[number]

export const findeBerufsgruppe = (label: string | null | undefined) =>
  BERUFSGRUPPEN.find((b) => b.label === label) ?? null
