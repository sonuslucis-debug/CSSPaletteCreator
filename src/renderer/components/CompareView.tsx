import { tagLabel } from '../../shared/project';
import { ROLE_KEYS, ROLE_META, type ResolvedVariation } from '../../shared/types';
import { MiniPreview } from './MiniPreview';

interface CompareViewProps {
  variations: ResolvedVariation[];
  activeId: string;
  onUse: (id: string) => void;
}

export function CompareView({ variations, activeId, onUse }: CompareViewProps) {
  return (
    <div className="compare-wrap" data-testid="compare-view">
      <div className="panel__strip">
        <span>Compare variations</span>
        <span className="panel__count">{variations.length} tabs</span>
      </div>
      <div className="compare-grid" data-testid="compare-grid">
        {variations.map((variation) => (
          <article
            key={variation.id}
            className={`compare-tile${variation.id === activeId ? ' is-active' : ''}`}
            data-variation-id={variation.id}
            data-testid={`compare-tile-${variation.id}`}
          >
            <header className="compare-tile__head">
              <div className="compare-tile__identity">
                <h3>{variation.name}</h3>
                <span className={`tag tag--kind tag--${variation.kind}`}>{tagLabel(variation.kind)}</span>
              </div>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => onUse(variation.id)}
                aria-label={`Use ${variation.name}`}
              >
                Use
              </button>
            </header>
            <div className="compare-tile__swatches" aria-hidden="true">
              {ROLE_KEYS.map((role) => (
                <span
                  key={role}
                  style={{ backgroundColor: variation.palette[role] }}
                  title={`${ROLE_META[role].label}: ${variation.palette[role]}`}
                />
              ))}
            </div>
            <div className="compare-tile__preview">
              <MiniPreview palette={variation.palette} label={variation.name} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
