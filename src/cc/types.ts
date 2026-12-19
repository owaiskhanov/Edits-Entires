export type CadenceThemeId =
  | 'sage'
  | 'sky'
  | 'lavender'
  | 'blush'
  | 'apricot'
  | 'seafoam'
  | 'ochre'
  | 'slate';

export type ReelStage = 'Planned' | 'Filmed' | 'Posted';

export type ReelStageFilter = 'All' | ReelStage;

export interface CadenceTheme {
  id: CadenceThemeId;
  name: string;
  bg: string;
  border: string;
  accent: string;
  text: string;
  weekdayBg: string;
}

// 8 Calm Brand Card Palettes (exact spec hex values with >= 4.5:1 ink contrast)
export const CADENCE_THEMES: CadenceTheme[] = [
  { id: 'sage', name: 'Sage', bg: '#F1F6F2', border: '#D5E3D8', accent: '#4A7859', text: '#1F2421', weekdayBg: '#F1F6F2' },
  { id: 'sky', name: 'Sky', bg: '#EFF5FA', border: '#D0DFEE', accent: '#44709E', text: '#1F2421', weekdayBg: '#EFF5FA' },
  { id: 'lavender', name: 'Lavender', bg: '#F4F1F8', border: '#DCD4E9', accent: '#695896', text: '#1F2421', weekdayBg: '#F4F1F8' },
  { id: 'blush', name: 'Blush', bg: '#F9F1F2', border: '#EBD3D7', accent: '#A35864', text: '#1F2421', weekdayBg: '#F9F1F2' },
  { id: 'apricot', name: 'Apricot', bg: '#FAF3EC', border: '#EBD8C6', accent: '#AA6B37', text: '#1F2421', weekdayBg: '#FAF3EC' },
  { id: 'seafoam', name: 'Seafoam', bg: '#EEF6F6', border: '#CBE0E0', accent: '#39787A', text: '#1F2421', weekdayBg: '#EEF6F6' },
  { id: 'ochre', name: 'Ochre', bg: '#F8F5EA', border: '#E6DEC0', accent: '#8E7524', text: '#1F2421', weekdayBg: '#F8F5EA' },
  { id: 'slate', name: 'Slate', bg: '#F2F3F5', border: '#D9DDE3', accent: '#546070', text: '#1F2421', weekdayBg: '#F2F3F5' },
];

export const REEL_STAGES: ReelStage[] = ['Planned', 'Filmed', 'Posted'];

// Universal Reel Stage Colors (consistent across every brand)
export const REEL_STAGE_STYLES: Record<
  ReelStage,
  { bg: string; border: string; indicator: string; text: string }
> = {
  Planned: { bg: '#EFF3F8', border: '#D1DCE8', indicator: '#4D6B8C', text: '#23384F' },
  Filmed: { bg: '#FBF2E4', border: '#ECD7B5', indicator: '#C2781F', text: '#6A410E' },
  Posted: { bg: '#E7F4EC', border: '#C1DEC9', indicator: '#2E7D52', text: '#1C4D32' },
};

export interface CadenceBrand {
  brandId: string;
  ownerId: string;
  name: string;
  logoUrl: string;
  theme: CadenceThemeId;
  orderIndex: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export const CONTENT_TYPES = [
  'Reel',
  'Carousel',
  'Story',
  'Static Post',
  'Short',
  'Other',
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];

export interface RegisteredEditorOption {
  uid: string;
  displayName: string;
  email: string;
}

export interface CadenceReel {
  reelId: string;
  brandId: string;
  ownerId: string;
  title: string;
  contentType: ContentType;
  link: string; // '' or http(s)://...
  editorName: string; // '' or editor display name
  editorUid: string; // '' or registered Firebase Auth UID
  linkedSubmissionId: string; // '' or synced /submissions doc ID
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  stage: ReelStage;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CadenceReelFormInput {
  contentType: ContentType;
  title: string;
  link: string;
  editorName: string;
  editorUid: string;
  date: string;
  stage?: ReelStage;
}

export interface CalendarDayCell {
  dateStr: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export interface PresetBrandSeed {
  name: string;
  theme: CadenceThemeId;
}

// Exact 15 pre-loaded brands in requested order & pastel themes (zero dummy reel entries)
export const PRESET_BRANDS: PresetBrandSeed[] = [
  { name: 'Skin Vibes', theme: 'blush' },
  { name: 'Ezzi Arts', theme: 'lavender' },
  { name: 'Green Leaf banquet', theme: 'sage' },
  { name: 'Golden Leaf', theme: 'ochre' },
  { name: 'CPLSS', theme: 'sky' },
  { name: 'DR Viral Desai Youtube', theme: 'slate' },
  { name: 'Vishal Hall', theme: 'apricot' },
  { name: 'HtheCofounder(Aryan)', theme: 'seafoam' },
  { name: 'Poppy Blue Fragrances', theme: 'sky' },
  { name: 'KRC', theme: 'slate' },
  { name: 'NHDT/LIFT', theme: 'apricot' },
  { name: 'Oreilly', theme: 'sage' },
  { name: 'PKS', theme: 'lavender' },
  { name: 'Dr Urusa', theme: 'blush' },
  { name: 'Dr Anju', theme: 'seafoam' },
];
