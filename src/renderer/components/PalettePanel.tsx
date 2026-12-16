import { useEffect, useState } from 'react';
import { normalizeHex } from '../../shared/colour';
import { contrastAgainstBackground } from '../../shared/project';
import { ROLE_KEYS, ROLE_META, type Palette, type ResolvedKind, type RoleKey } from '../../shared/types';

interface RoleRowProps {
  role: RoleKey;
  value: string;
  palette: Palette;
  onChange: (next: Palette) => void;
}

function ratioClass(ratio: number): string {
  if (ratio >= 4.5) return 'ratio--good';
  if (ratio >= 3) return 'ratio--mid';
  return 'ratio--low';
}

function RoleRow({ role, value, palette, onChange }: RoleRowProps) {
  const meta = ROLE_META[role];
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft((previous) => (normalizeHex(previous) === value ? previous : value));
  }, [value]);

  const parsed = normalizeHex(draft);
  const invalid = parsed === null;
  const ratio = contrastAgainstBackground(palette, role);
  const ratioTitle =
    role === 'background'
      ? 'Contrast against text'
      : 'Contrast against background (informational; WCAG AA text target is 4.5:1)';

  const handleHexChange = (raw: string) => {
    setDraft(raw);
    const normalized = normalizeHex(raw);
    if (normalized && normalized !== value) {
      onChange({ ...palette, [role]: normalized });
    }
  };

  const handleBlur = () => {
    const normalized = normalizeHex(draft);
    if (normalized) setDraft(normalized);
    else setDraft(value);
  };

  const handlePickerChange = (raw: string) => {
    const normalized = normalizeHex(raw);
    if (!normalized) return;
    setDraft(normalized);
    if (normalized !== value) onChange({ ...palette, [role]: normalized });
  };

  return (
    <div className="role-row" data-role={role} data-testid={`role-row-${role}`}>
      <input
        type="color"
        className="role-swatch"
        value={value}
        onChange={(event) => handlePickerChange(event.target.value)}
        aria-label={`${meta.label} colour picker`}
        title={`Pick ${meta.label.toLowerCase()} colour`}
      />
      <span className="role-name" title={meta.cssVar}>
        {meta.label}
      </span>
      <input
        type="text"
        className={`role-hex${invalid ? ' is-invalid' : ''}`}
        value={draft}
        onChange={(event) => handleHexChange(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(value);
            event.currentTarget.blur();
          }
        }}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        aria-label={`${meta.label} hex`}
        aria-invalid={invalid}
        data-testid={`hex-${role}`}
      />
      {invalid ? (
        <span className="ratio ratio--invalid" role="alert" data-testid={`hex-error-${role}`} title="Enter 3 or 6 hex digits, e.g. #e85a1e">
          Invalid
        </span>
      ) : (
        <span className={`ratio ${ratioClass(ratio)}`} title={ratioTitle} data-testid={`contrast-${role}`}>
          {ratio.toFixed(1)}:1
        </span>
      )}
    </div>
  );
}

interface PalettePanelProps {
  palette: Palette;
  activeName: string;
  activeKind: ResolvedKind;
  onChange: (next: Palette) => void;
}

export function PalettePanel({ palette, activeName, activeKind, onChange }: PalettePanelProps) {
  const isAuto = activeKind === 'auto-light' || activeKind === 'auto-dark';
  return (
    <section className="panel palette-panel" aria-labelledby="palette-panel-title">
      <div className="panel__strip">
        <span id="palette-panel-title">Palette — {activeName}</span>
        <span className="panel__count">{ROLE_KEYS.length} roles</span>
      </div>
      <div className="panel__body panel__body--compact">
        <div className="role-list" role="group" aria-label="Palette colour roles">
          {ROLE_KEYS.map((role) => (
            <RoleRow key={role} role={role} value={palette[role]} palette={palette} onChange={onChange} />
          ))}
        </div>
        {isAuto ? (
          <p className="hint" data-testid="auto-edit-hint">
            Auto-derived from Base. Editing a role turns this tab into a custom variation.
          </p>
        ) : null}
      </div>
    </section>
  );
}
