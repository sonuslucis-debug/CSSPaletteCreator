import { useEffect, useRef, useState } from 'react';
import type { AddVariationKind } from '../../shared/project';
import { CONVENTION_META, type ConventionId, type ResolvedVariation } from '../../shared/types';
import { LockIcon } from './LockIcon';

interface VariationTabsProps {
  variations: ResolvedVariation[];
  activeId: string;
  lockedIds: string[];
  convention: ConventionId;
  canAddAutoLight: boolean;
  canAddAutoDark: boolean;
  onSelect: (id: string) => void;
  onAdd: (kind: AddVariationKind) => void;
}

export function VariationTabs({
  variations,
  activeId,
  lockedIds,
  convention,
  canAddAutoLight,
  canAddAutoDark,
  onSelect,
  onAdd,
}: VariationTabsProps) {
  const [open, setOpen] = useState(false);
  const addRef = useRef<HTMLDivElement>(null);
  const active = variations.find((variation) => variation.id === activeId) ?? variations[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (addRef.current && !addRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const choose = (kind: AddVariationKind) => {
    setOpen(false);
    onAdd(kind);
  };

  return (
    <div className="var-tabs-bar" data-testid="variation-tabs">
      <div className="var-tabs" role="tablist" aria-label="Palette variations">
        {variations.map((variation) => {
          const selected = variation.id === activeId;
          const auto = variation.kind === 'auto-light' || variation.kind === 'auto-dark';
          const locked = lockedIds.includes(variation.id);
          return (
            <button
              key={variation.id}
              type="button"
              role="tab"
              id={`tab-${variation.id}`}
              aria-selected={selected}
              className={`var-tab${selected ? ' is-active' : ''}${locked ? ' is-locked' : ''}`}
              data-variation-id={variation.id}
              data-testid={`tab-${variation.id}`}
              data-locked={locked ? 'true' : 'false'}
              onClick={() => onSelect(variation.id)}
              title={`${variation.name} (${variation.kind === 'base' ? 'master' : auto ? 'auto' : 'custom'})${locked ? ' · follows rotation' : ''}`}
            >
              <span className="var-tab__name">{variation.name}</span>
              {locked ? (
                <span className="var-tab__lock" data-testid={`tab-lock-${variation.id}`}>
                  <LockIcon locked size={10} />
                </span>
              ) : null}
              {auto ? <span className="var-tab__dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      <div className="add-wrap" ref={addRef}>
        <button
          type="button"
          className="btn btn--sm add-btn"
          aria-label="Add variation"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          data-testid="add-variation"
        >
          +
        </button>
        {open ? (
          <div className="add-menu" role="menu" aria-label="Add variation" data-testid="add-menu">
            <button type="button" role="menuitem" onClick={() => choose('duplicate')}>
              Duplicate “{active?.name ?? 'Base'}”
            </button>
            <button type="button" role="menuitem" onClick={() => choose('random')}>
              New randomised ({CONVENTION_META[convention].label})
            </button>
            <button type="button" role="menuitem" onClick={() => choose('empty')}>
              New from Base
            </button>
            {canAddAutoLight || canAddAutoDark ? <hr /> : null}
            {canAddAutoLight ? (
              <button type="button" role="menuitem" onClick={() => choose('auto-light')}>
                Add auto Light
              </button>
            ) : null}
            {canAddAutoDark ? (
              <button type="button" role="menuitem" onClick={() => choose('auto-dark')}>
                Add auto Dark
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <span className="tabs-hint">Each tab is a saved variation of your theme</span>
    </div>
  );
}
