import type { CSSProperties } from 'react';
import { readableOn } from '../shared/colour';
import type { Palette } from '../shared/types';

/** Scopes palette roles into CSS custom properties used only by the mock previews. */
export function previewStyle(palette: Palette): CSSProperties {
  return {
    '--pv-primary': palette.primary,
    '--pv-secondary': palette.secondary,
    '--pv-accent': palette.accent,
    '--pv-bg': palette.background,
    '--pv-surface': palette.surface,
    '--pv-text': palette.text,
    '--pv-muted': palette.textMuted,
    '--pv-success': palette.success,
    '--pv-warning': palette.warning,
    '--pv-danger': palette.danger,
    '--pv-info': palette.info,
    '--pv-border': palette.border,
    '--pv-on-primary': readableOn(palette.primary),
    '--pv-on-secondary': readableOn(palette.secondary),
    '--pv-on-accent': readableOn(palette.accent),
    '--pv-on-success': readableOn(palette.success),
    '--pv-on-warning': readableOn(palette.warning),
    '--pv-on-danger': readableOn(palette.danger),
    '--pv-on-info': readableOn(palette.info),
  } as CSSProperties;
}
