import { SchoolClass } from '../types/rapor';

export interface ClassPromotionSuggestion {
  levelLabel: string;
  isFinalGrade: boolean;
  suggestedNextName: string | null;
  suggestedPhase: string;
  matchedTargetClass: SchoolClass | null;
}

const ROMAN_MAP: Array<{
  pattern: string;
  next: string | null;
  phase: string;
  isFinal: boolean;
}> = [
  { pattern: 'XII', next: null, phase: 'Fase F', isFinal: true },
  { pattern: 'XI', next: 'XII', phase: 'Fase F', isFinal: false },
  { pattern: 'X', next: 'XI', phase: 'Fase F', isFinal: false },
  { pattern: 'VIII', next: 'IX', phase: 'Fase D', isFinal: false },
  { pattern: 'VII', next: 'VIII', phase: 'Fase D', isFinal: false },
  { pattern: 'IX', next: null, phase: 'Fase D', isFinal: true },
  { pattern: 'VI', next: null, phase: 'Fase C', isFinal: true },
  { pattern: 'V', next: 'VI', phase: 'Fase C', isFinal: false },
  { pattern: 'IV', next: 'V', phase: 'Fase C', isFinal: false },
  { pattern: 'III', next: 'IV', phase: 'Fase B', isFinal: false },
  { pattern: 'II', next: 'III', phase: 'Fase B', isFinal: false },
  { pattern: 'I', next: 'II', phase: 'Fase A', isFinal: false },
];

const NUMBER_MAP: Array<{
  num: string;
  next: string | null;
  phase: string;
  isFinal: boolean;
}> = [
  { num: '12', next: null, phase: 'Fase F', isFinal: true },
  { num: '11', next: '12', phase: 'Fase F', isFinal: false },
  { num: '10', next: '11', phase: 'Fase F', isFinal: false },
  { num: '9', next: null, phase: 'Fase D', isFinal: true },
  { num: '8', next: '9', phase: 'Fase D', isFinal: false },
  { num: '7', next: '8', phase: 'Fase D', isFinal: false },
  { num: '6', next: null, phase: 'Fase C', isFinal: true },
  { num: '5', next: '6', phase: 'Fase C', isFinal: false },
  { num: '4', next: '5', phase: 'Fase C', isFinal: false },
  { num: '3', next: '4', phase: 'Fase B', isFinal: false },
  { num: '2', next: '3', phase: 'Fase B', isFinal: false },
  { num: '1', next: '2', phase: 'Fase A', isFinal: false },
];

function normalizeClassNameForMatch(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isStudentMarkedStayInClass(promotionStatus?: string | null): boolean {
  const lower = String(promotionStatus ?? '').trim().toLowerCase();
  if (!lower) return false;
  return (
    lower.includes('tinggal') ||
    lower.includes('tidak naik') ||
    lower.includes('mengulang')
  );
}

export function detectClassPromotionSuggestion(
  sourceClass: SchoolClass,
  allClasses: SchoolClass[]
): ClassPromotionSuggestion {
  const rawName = sourceClass.name.trim();
  let prefixWord = '';
  let coreName = rawName;

  const kelasPrefixMatch = rawName.match(/^(kelas\s+)(.+)$/i);
  if (kelasPrefixMatch) {
    prefixWord = kelasPrefixMatch[1];
    coreName = kelasPrefixMatch[2].trim();
  }

  let levelLabel = '';
  let isFinalGrade = false;
  let suggestedCoreNext: string | null = null;
  let suggestedPhase = sourceClass.phase || 'Fase F';

  // 1. Check Roman numerals (ordered longest-first inside ROMAN_MAP)
  for (const item of ROMAN_MAP) {
    const regex = new RegExp(`^(${item.pattern})(?:($|[\\s\\-_.].*))`, 'i');
    const match = coreName.match(regex);
    if (match) {
      levelLabel = item.pattern;
      isFinalGrade = item.isFinal;
      suggestedPhase = item.phase;
      if (item.next) {
        const suffix = match[2] ?? '';
        suggestedCoreNext = `${item.next}${suffix}`;
      }
      break;
    }
  }

  // 2. Check numeric grade levels if Roman numeral wasn't matched
  if (!levelLabel) {
    for (const item of NUMBER_MAP) {
      const regex = new RegExp(`^(${item.num})(?:($|[\\s\\-_A-Za-z.].*))`);
      const match = coreName.match(regex);
      if (match) {
        levelLabel = item.num;
        isFinalGrade = item.isFinal;
        suggestedPhase = item.phase;
        if (item.next) {
          const suffix = match[2] ?? '';
          suggestedCoreNext = `${item.next}${suffix}`;
        }
        break;
      }
    }
  }

  const suggestedNextName = suggestedCoreNext
    ? `${prefixWord}${suggestedCoreNext}`.replace(/\s+/g, ' ').trim()
    : null;

  let matchedTargetClass: SchoolClass | null = null;
  if (suggestedNextName) {
    const targetNorm = normalizeClassNameForMatch(suggestedNextName);
    const candidates = allClasses.filter(
      (c) => c.id !== sourceClass.id && normalizeClassNameForMatch(c.name) === targetNorm
    );
    if (candidates.length > 0) {
      matchedTargetClass =
        candidates.find(
          (c) =>
            (sourceClass.majorId && c.majorId === sourceClass.majorId) ||
            (sourceClass.major && c.major === sourceClass.major)
        ) ?? candidates[0];
    }
  }

  return {
    levelLabel,
    isFinalGrade,
    suggestedNextName,
    suggestedPhase,
    matchedTargetClass,
  };
}
