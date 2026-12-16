import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { hexToHsl } from '../../shared/colour';
import { CHROMATIC_ROLES } from '../../shared/harmony';
import { ROLE_META, type Palette, type ResolvedVariation } from '../../shared/types';
import { LockIcon } from './LockIcon';

interface HueWheelProps {
  palette: Palette;
  angle: number;
  onAngleChange: (angle: number) => void;
}

/** Interactive hue ring: drag around it to rotate every role's hue by the same delta. */
export function HueWheel({ palette, angle, onAngleChange }: HueWheelProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startPointerAngle: number; startAngle: number } | null>(null);

  const pointerAngle = (event: ReactPointerEvent<HTMLDivElement>): number => {
    const rect = ringRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startPointerAngle: pointerAngle(event),
      startAngle: angle,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    let delta = pointerAngle(event) - drag.startPointerAngle;
    delta = ((delta + 540) % 360) - 180;
    const next = Math.round(((((drag.startAngle + delta) % 360) + 360) % 360) * 10) / 10;
    onAngleChange(next);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  };

  return (
    <div
      ref={ringRef}
      className="hue-wheel"
      data-testid="hue-wheel"
      title="Drag around the ring to rotate every hue by the same angle"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      role="presentation"
    >
      <div className="hue-wheel__ring" />
      <div className="hue-wheel__inner" />
      {CHROMATIC_ROLES.map((role) => {
        const hue = hexToHsl(palette[role]).h;
        return (
          <span
            key={role}
            className={`hue-marker hue-marker--${role}`}
            style={{
              backgroundColor: palette[role],
              transform: `rotate(${hue}deg) translateY(-56px) rotate(${-hue}deg)`,
            }}
            title={`${ROLE_META[role].label} · ${Math.round(hue)}°`}
          />
        );
      })}
      <span
        className="hue-wheel__handle"
        style={{ transform: `rotate(${angle}deg) translateY(-56px)` }}
        aria-hidden="true"
      >
        <span style={{ transform: `rotate(${-angle}deg)` }}>↻</span>
      </span>
      <div className="hue-wheel__hub">
        <span>{Math.round(angle)}°</span>
        <small>shift</small>
      </div>
    </div>
  );
}

interface WheelShiftPanelProps {
  palette: Palette;
  angle: number;
  variations: ResolvedVariation[];
  lockedIds: string[];
  lockedSwatchCount: number;
  onToggleLock: (id: string) => void;
  onAngleChange: (angle: number) => void;
}

function clampAngle(value: number): number {
  return Math.min(360, Math.max(0, Math.round(value)));
}

function lockTitle(variation: ResolvedVariation, locked: boolean): string {
  if (locked) {
    return `${variation.name} follows wheel shifts — click to unlock`;
  }
  if (variation.kind === 'base') {
    return 'Lock Base so auto Light/Dark and other locked tabs travel with any rotation';
  }
  if (variation.kind === 'auto-light' || variation.kind === 'auto-dark') {
    return `Lock ${variation.name} to follow shifts of other tabs (it already follows Base automatically)`;
  }
  return `Lock ${variation.name} to follow wheel shifts applied to the active tab`;
}

export function WheelShiftPanel({
  palette,
  angle,
  variations,
  lockedIds,
  lockedSwatchCount,
  onToggleLock,
  onAngleChange,
}: WheelShiftPanelProps) {
  const nudge = (delta: number) => {
    const next = (((angle + delta) % 360) + 360) % 360;
    onAngleChange(next);
  };
  const lockedCount = lockedIds.length;

  return (
    <section className="panel wheel-panel" aria-labelledby="wheel-panel-title">
      <div className="panel__strip">
        <span id="wheel-panel-title">Wheel shift</span>
        <span className="panel__count" data-testid="shift-angle-display">
          {Math.round(angle)}°
        </span>
      </div>
      <div className="panel__body panel__body--compact wheel-panel__body">
        <HueWheel palette={palette} angle={angle} onAngleChange={onAngleChange} />
        <div className="wheel-controls">
          <input
            type="range"
            className="range wheel-range"
            min={0}
            max={360}
            step={1}
            value={angle}
            onChange={(event) => onAngleChange(clampAngle(event.target.valueAsNumber))}
            aria-label="Hue shift slider"
            data-testid="shift-slider"
          />
          <div className="wheel-row">
            <label className="field-row__label wheel-degrees-label" htmlFor="shift-degrees">
              Degrees
            </label>
            <input
              id="shift-degrees"
              type="number"
              className="wheel-number"
              min={0}
              max={360}
              step={1}
              value={angle}
              onChange={(event) => {
                const next = event.target.valueAsNumber;
                if (Number.isFinite(next)) onAngleChange(clampAngle(next));
              }}
              aria-label="Hue shift degrees"
              data-testid="shift-degrees"
            />
            <button
              type="button"
              className="btn btn--sm wheel-nudge"
              onClick={() => nudge(-15)}
              aria-label="Rotate -15 degrees"
              title="Rotate -15 degrees"
            >
              −15°
            </button>
            <button
              type="button"
              className="btn btn--sm wheel-nudge"
              onClick={() => nudge(-1)}
              aria-label="Rotate -1 degree"
              title="Rotate -1 degree"
            >
              −1°
            </button>
            <button
              type="button"
              className="btn btn--sm wheel-nudge"
              onClick={() => nudge(1)}
              aria-label="Rotate +1 degree"
              title="Rotate +1 degree"
            >
              +1°
            </button>
            <button
              type="button"
              className="btn btn--sm wheel-nudge"
              onClick={() => nudge(15)}
              aria-label="Rotate +15 degrees"
              title="Rotate +15 degrees"
            >
              +15°
            </button>
          </div>
          <div className="wheel-row wheel-row--footer">
            <span className="hint" data-testid="wheel-shift-hint">
              {lockedSwatchCount === 0
                ? 'Rotates every role by the same angle.'
                : lockedSwatchCount >= 12
                  ? 'All 12 swatches are locked — unlock one to rotate.'
                  : `${lockedSwatchCount} locked ${lockedSwatchCount === 1 ? 'swatch stays' : 'swatches stay'} fixed; other roles rotate.`}
            </span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => onAngleChange(0)}
              disabled={angle === 0}
              data-testid="shift-reset"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="rotation-locks" data-testid="rotation-locks">
          <div className="rotation-locks__head">
            <span className="field-row__label wheel-locks-label">Follow rotation</span>
            <span className="hint" data-testid="rotation-lock-count">
              {lockedCount} locked
            </span>
          </div>
          <div className="lock-chips" role="group" aria-label="Lock palettes to follow wheel shifts">
            {variations.map((variation) => {
              const locked = lockedIds.includes(variation.id);
              return (
                <button
                  key={variation.id}
                  type="button"
                  className={`lock-chip${locked ? ' is-locked' : ''}`}
                  aria-pressed={locked}
                  aria-label={`${locked ? 'Unlock' : 'Lock'} ${variation.name} for rotation`}
                  title={lockTitle(variation, locked)}
                  onClick={() => onToggleLock(variation.id)}
                  data-testid={`lock-chip-${variation.id}`}
                >
                  <LockIcon locked={locked} size={11} />
                  <span>{variation.name}</span>
                </button>
              );
            })}
          </div>
          <p className="hint rotation-locks__hint">
            Locked tabs rotate with the active palette. Lock <strong>Base</strong> to carry auto Light and
            Dark along on any shift.
          </p>
        </div>
      </div>
    </section>
  );
}
