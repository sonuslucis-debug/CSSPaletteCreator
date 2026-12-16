import { relativeLuminance } from './colour';
import { resolveVariations, slugify } from './project';
import { ROLE_KEYS, ROLE_META, type ExportFile, type Palette, type Project, type ResolvedVariation } from './types';

/** Chooses the CSS `color-scheme` hint from the palette's background luminance. */
export function cssColorScheme(palette: Palette): 'light' | 'dark' {
  return relativeLuminance(palette.background) > 0.4 ? 'light' : 'dark';
}

function cleanComment(text: string): string {
  return text.replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ').trim();
}

/** Formats one variation as a standalone CSS custom-property file. */
export function buildCssForVariation(
  themeName: string,
  variationName: string,
  palette: Palette,
  generatedAt: string,
): string {
  const scheme = cssColorScheme(palette);
  const lines = [
    `/* CSS Palette Creator — ${cleanComment(themeName)} / ${cleanComment(variationName)}`,
    ` * Generated ${cleanComment(generatedAt)}`,
    ' */',
    '',
    ':root {',
    `  color-scheme: ${scheme};`,
    ...ROLE_KEYS.map((role) => `  ${ROLE_META[role].cssVar}: ${palette[role]};`),
    '}',
    '',
  ];
  return lines.join('\n');
}

export interface ExportPlanItem {
  variation: ResolvedVariation;
  filename: string;
  content: string;
}

export function isSafeExportFilename(filename: string): boolean {
  if (typeof filename !== 'string') return false;
  if (filename.length < 5 || filename.length > 120) return false;
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) return false;
  return /^[a-z0-9][a-z0-9._-]*\.css$/.test(filename);
}

/**
 * Builds export filenames and CSS contents in tab order for the selected variation ids.
 * Filenames are `<theme-slug>--<variation-slug>.css`; collisions gain `-2`, `-3`, … suffixes.
 */
export function buildExportPlan(
  project: Project,
  selectedIds: readonly string[],
  generatedAt: string = new Date().toISOString(),
): ExportPlanItem[] {
  const resolved = resolveVariations(project);
  const selected = new Set(selectedIds);
  const themeSlug = slugify(project.themeName, 'theme');
  const used = new Set<string>();
  const plan: ExportPlanItem[] = [];

  for (const variation of resolved) {
    if (!selected.has(variation.id)) continue;
    const variationSlug = slugify(variation.name, 'variation');
    const baseName = `${themeSlug}--${variationSlug}`.slice(0, 100);
    let filename = `${baseName}.css`;
    let suffix = 2;
    while (used.has(filename)) {
      filename = `${baseName}-${suffix}.css`;
      suffix += 1;
    }
    used.add(filename);
    plan.push({
      variation,
      filename,
      content: buildCssForVariation(project.themeName, variation.name, variation.palette, generatedAt),
    });
  }
  return plan;
}

export function buildExportFiles(
  project: Project,
  selectedIds: readonly string[],
  generatedAt: string = new Date().toISOString(),
): ExportFile[] {
  return buildExportPlan(project, selectedIds, generatedAt).map(({ filename, content }) => ({
    filename,
    content,
  }));
}
