import { CONVENTION_IDS, CONVENTION_META, type ConventionId } from '../../shared/types';

interface RandomisePanelProps {
  convention: ConventionId;
  activeName: string;
  onConventionChange: (convention: ConventionId) => void;
  onRandomise: () => void;
}

export function RandomisePanel({
  convention,
  activeName,
  onConventionChange,
  onRandomise,
}: RandomisePanelProps) {
  const meta = CONVENTION_META[convention];
  return (
    <section className="panel randomise-panel" aria-labelledby="randomise-panel-title">
      <div className="panel__strip">
        <span id="randomise-panel-title">Randomise</span>
        <span className="panel__count">{meta.label}</span>
      </div>
      <div className="panel__body panel__body--compact">
        <div className="control">
          <label className="control__label" htmlFor="convention-select">
            Colour convention
          </label>
          <select
            id="convention-select"
            aria-label="Colour convention"
            data-testid="convention-select"
            value={convention}
            onChange={(event) => onConventionChange(event.target.value as ConventionId)}
          >
            {CONVENTION_IDS.map((id) => (
              <option key={id} value={id}>
                {CONVENTION_META[id].label}
              </option>
            ))}
          </select>
        </div>
        <p className="hint" data-testid="convention-description">
          {meta.description}
        </p>
        <div className="panel-actions">
          <button type="button" className="btn randomise-btn" onClick={onRandomise} data-testid="randomise-button">
            Randomise palette
          </button>
          <span className="hint hint--right">
            Applies to <strong>{activeName}</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
