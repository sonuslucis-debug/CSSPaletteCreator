import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { hexToHsl } from '../../shared/colour';
import { CHROMATIC_ROLES } from '../../shared/harmony';
import { ROLE_META, type Palette } from '../../shared/types';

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
  onAngleChange: (angle: number) => void;
}

function clampAngle(value: number): number {
  return Math.min(360, Math.max(0, Math.round(value)));
}

export function WheelShiftPanel({ palette, angle, onAngleChange }: WheelShiftPanelProps) {
  const nudge = (delta: number) => {
    const next = (((angle + delta) % 360) + 360) % 360;
    onAngleChange(next);
  };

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
            <span className="hint">Rotates every role by the same angle.</span>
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
      </div>
    </section>
  );
}
