import type { Palette } from '../../shared/types';
import { previewStyle } from '../previewStyle';

/** Compact, fluid mock desktop used inside each Compare tile. */
export function MiniPreview({ palette, label }: { palette: Palette; label: string }) {
  return (
    <div className="mini-preview" style={previewStyle(palette)} aria-hidden="true" data-mini-preview={label}>
      <div className="mini-window">
        <div className="mini-titlebar">
          <span />
          <span />
          <span />
          <div className="mini-title">Preview</div>
        </div>
        <div className="mini-body">
          <div className="mini-side">
            <span className="mini-logo" />
            <span className="mini-nav is-active" />
            <span className="mini-nav" />
            <span className="mini-nav" />
            <span className="mini-nav" />
          </div>
          <div className="mini-content">
            <div className="mini-top">
              <span className="mini-search" />
              <span className="mini-btn mini-btn--primary" />
            </div>
            <div className="mini-cards">
              <div className="mini-card">
                <div className="mini-bar" />
                <div className="mini-lines">
                  <span />
                  <span />
                </div>
              </div>
              <div className="mini-card mini-card--primary">
                <div className="mini-bar" />
                <div className="mini-lines">
                  <span />
                  <span />
                </div>
              </div>
              <div className="mini-card mini-card--accent">
                <div className="mini-bar" />
                <div className="mini-lines">
                  <span />
                  <span />
                </div>
              </div>
            </div>
            <div className="mini-panel">
              <div className="mini-row mini-row--head">
                <span />
                <span />
                <span />
              </div>
              <div className="mini-row">
                <span />
                <span />
                <span className="mini-tag mini-tag--success" />
              </div>
              <div className="mini-row">
                <span />
                <span />
                <span className="mini-tag mini-tag--warning" />
              </div>
              <div className="mini-row">
                <span />
                <span />
                <span className="mini-tag mini-tag--danger" />
              </div>
            </div>
            <div className="mini-actions">
              <span className="mini-btn mini-btn--primary" />
              <span className="mini-btn mini-btn--secondary" />
              <span className="mini-btn mini-btn--outline" />
            </div>
          </div>
        </div>
      </div>
      <div className="mini-dialog">
        <div className="mini-dialog__title" />
        <div className="mini-dialog__line" />
        <div className="mini-dialog__line mini-dialog__line--short" />
        <div className="mini-dialog__actions">
          <span className="mini-btn mini-btn--outline" />
          <span className="mini-btn mini-btn--primary" />
        </div>
      </div>
    </div>
  );
}
