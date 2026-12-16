import { useEffect, useState } from 'react';
import { normalizeHex } from '../../shared/colour';
import { contrastAgainstBackground } from '../../shared/project';
import { ROLE_KEYS, ROLE_META, type Palette, type ResolvedKind, type RoleKey } from '../../shared/types';
import { LockIcon } from './LockIcon';

interface RoleRowProps {
  role: RoleKey;
  value: string;
  palette: Palette;
  locked: boolean;
  onChange: (next: Palette) => void;
  onToggleLock: () => void;
}

function ratioClass(ratio: number): string {
  if (ratio >= 4.5) return 'ratio--good';
  if (ratio >= 3) return 'ratio--mid';
  return 'ratio--low';
}

function RoleRow({ role, value, palette, locked, onChange, onToggleLock }: RoleRowProps) {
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
    <div
      className={`role-row${locked ? ' is-locked' : ''}`}
      data-role={role}
      data-locked={locked ? 'true' : 'false'}
      data-testid={`role-row-${role}`}
    >
      <button
        type="button"
        className="role-lock"
        aria-pressed={locked}
        aria-label={`${locked ? 'Unlock' : 'Lock'} ${meta.label} swatch`}
        title={
          locked
            ? `${meta.label} is locked — kept unchanged by edits, randomise, wheel shift and image apply. Click to unlock.`
            : `Lock ${meta.label} so edits, randomise, wheel shift and image apply leave it unchanged.`
        }
        onClick={onToggleLock}
        data-testid={`role-lock-${role}`}
      >
        <LockIcon locked={locked} size={11} />
      </button>
      <input
        type="color"
        className="role-swatch"
        value={value}
        onChange={(event) => handlePickerChange(event.target.value)}
        disabled={locked}
        aria-label={`${meta.label} colour picker`}
        title={locked ? `${meta.label} is locked — unlock to change` : `Pick ${meta.label.toLowerCase()} colour`}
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
        disabled={locked}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        aria-label={`${meta.label} hex`}
        aria-invalid={invalid}
        title={locked ? `${meta.label} is locked — unlock to change` : undefined}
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
  lockedRoles: RoleKey[];
  onChange: (next: Palette) => void;
  onToggleRoleLock: (role: RoleKey) => void;
}

export function PalettePanel({
  palette,
  activeName,
  activeKind,
  lockedRoles,
  onChange,
  onToggleRoleLock,
}: PalettePanelProps) {
  const isAuto = activeKind === 'auto-light' || activeKind === 'auto-dark';
  const lockedCount = lockedRoles.length;
  const autoHint =
    lockedCount > 0
      ? `Auto-derived from Base. Changes detach to Custom and keep ${lockedCount === 1 ? 'the locked swatch' : `${lockedCount} locked swatches`}; Base changes still refresh it.`
      : 'Auto-derived from Base. Editing a role turns this tab into a custom variation.';
  return (
    <section className="panel palette-panel" aria-labelledby="palette-panel-title">
      <div className="panel__strip">
        <span id="palette-panel-title">Palette — {activeName}</span>
        <span className="panel__count">
          {lockedCount > 0 ? `${ROLE_KEYS.length} roles · ${lockedCount} locked` : `${ROLE_KEYS.length} roles`}
        </span>
      </div>
      <div className="panel__body panel__body--compact">
        <div className="role-list" role="group" aria-label="Palette colour roles">
          {ROLE_KEYS.map((role) => (
            <RoleRow
              key={role}
              role={role}
              value={palette[role]}
              palette={palette}
              locked={lockedRoles.includes(role)}
              onChange={onChange}
              onToggleLock={() => onToggleRoleLock(role)}
            />
          ))}
        </div>
        {isAuto ? (
          <p className="hint" data-testid="auto-edit-hint">
            {autoHint}
          </p>
        ) : null}
        {!isAuto && lockedCount > 0 ? (
          <p className="hint" data-testid="role-lock-hint">
            {lockedCount === ROLE_KEYS.length
              ? 'All 12 swatches are locked — unlock one to randomise or rotate.'
              : `${lockedCount} locked ${lockedCount === 1 ? 'swatch is' : 'swatches are'} kept unchanged by edits, randomise, wheel shift and image apply.`}
          </p>
        ) : null}
      </div>
    </section>
  );
}
