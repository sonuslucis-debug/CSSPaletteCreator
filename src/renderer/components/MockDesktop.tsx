import type { Palette } from '../../shared/types';
import { previewStyle } from '../previewStyle';

/**
 * Inert mock desktop shown in the preview and compare views. Everything is `aria-hidden`
 * and non-interactive: colours come from the active palette via `--pv-*` custom properties.
 */
export function MockDesktop({ palette }: { palette: Palette }) {
  return (
    <div className="preview-stage" style={previewStyle(palette)} data-testid="preview-stage">
      <div className="mock-desktop" data-testid="mock-desktop" aria-hidden="true">
        <div className="mock-window">
          <div className="mock-titlebar">
            <div className="mock-titlebar__dots">
              <span />
              <span />
              <span />
            </div>
            <span className="mock-titlebar__title">Mock Workspace — Preview</span>
            <span className="mock-titlebar__tag">Preview</span>
          </div>

          <div className="mock-app">
            <aside className="mock-sidebar">
              <div className="mock-sidebar__brand">
                <span className="mock-sidebar__mark">P</span>
                <span>Palette App</span>
              </div>
              <nav className="mock-nav">
                <div className="mock-nav__item is-active">Overview</div>
                <div className="mock-nav__item">Projects</div>
                <div className="mock-nav__item">Components</div>
                <div className="mock-nav__item">Reports</div>
                <div className="mock-nav__item">Settings</div>
              </nav>
              <div className="mock-sidebar__note">
                <strong>Live preview</strong>
                <span>Every colour here comes from your palette roles.</span>
              </div>
            </aside>

            <div className="mock-main">
              <header className="mock-topbar">
                <div className="mock-search">Search projects…</div>
                <div className="mock-topbar__right">
                  <span className="mock-tag mock-tag--success">Synced</span>
                  <span className="mock-avatar">SL</span>
                </div>
              </header>

              <div className="mock-content">
                <div className="mock-heading">
                  <div>
                    <div className="mock-heading__title">Dashboard overview</div>
                    <div className="mock-heading__sub">A live test area for your palette roles</div>
                  </div>
                  <div className="mock-heading__actions">
                    <span className="mock-btn mock-btn--secondary">Import</span>
                    <span className="mock-btn mock-btn--primary">New project</span>
                  </div>
                </div>

                <div className="mock-stats">
                  <div className="mock-stat">
                    <span className="mock-stat__label">Active users</span>
                    <span className="mock-stat__value">2,480</span>
                    <span className="mock-stat__delta">+12.4% this week</span>
                  </div>
                  <div className="mock-stat mock-stat--primary">
                    <span className="mock-stat__label">Revenue</span>
                    <span className="mock-stat__value">$18.2k</span>
                    <span className="mock-stat__delta">+8.1% this month</span>
                  </div>
                  <div className="mock-stat mock-stat--accent">
                    <span className="mock-stat__label">Conversion</span>
                    <span className="mock-stat__value">4.7%</span>
                    <span className="mock-stat__delta">+0.6 pts</span>
                  </div>
                </div>

                <div className="mock-columns">
                  <div className="mock-card mock-card--table">
                    <div className="mock-card__head">
                      <span className="mock-card__title">Recent projects</span>
                      <span className="mock-tag mock-tag--info">Live</span>
                    </div>
                    <div className="mock-table">
                      <div className="mock-table__row mock-table__row--head">
                        <span>Project</span>
                        <span>Owner</span>
                        <span>Status</span>
                        <span>Progress</span>
                      </div>
                      <div className="mock-table__row">
                        <span>Atlas redesign</span>
                        <span>Alex</span>
                        <span>
                          <span className="mock-tag mock-tag--success">Active</span>
                        </span>
                        <span className="mock-mini-progress">
                          <span style={{ width: '82%' }} />
                        </span>
                      </div>
                      <div className="mock-table__row">
                        <span>Mobile theme</span>
                        <span>Riley</span>
                        <span>
                          <span className="mock-tag mock-tag--warning">Review</span>
                        </span>
                        <span className="mock-mini-progress">
                          <span style={{ width: '54%' }} />
                        </span>
                      </div>
                      <div className="mock-table__row">
                        <span>Brand tokens</span>
                        <span>Sam</span>
                        <span>
                          <span className="mock-tag mock-tag--danger">Blocked</span>
                        </span>
                        <span className="mock-mini-progress">
                          <span style={{ width: '28%' }} />
                        </span>
                      </div>
                    </div>
                    <div className="mock-alert mock-alert--info">
                      <strong>Heads up</strong>
                      <span>Info alerts use the info role with a tinted surface.</span>
                    </div>
                  </div>

                  <div className="mock-card mock-card--form">
                    <div className="mock-card__head">
                      <span className="mock-card__title">Quick settings</span>
                      <span className="mock-tag mock-tag--warning">Draft</span>
                    </div>
                    <div className="mock-field">
                      <span className="mock-field__label">Display name</span>
                      <div className="mock-input">Alex Morgan</div>
                    </div>
                    <div className="mock-field">
                      <span className="mock-field__label">Workspace</span>
                      <div className="mock-select">
                        Design system <span>▾</span>
                      </div>
                    </div>
                    <div className="mock-checks">
                      <span className="mock-check">
                        <span className="mock-checkbox is-checked">✓</span>Email updates
                      </span>
                      <span className="mock-check">
                        <span className="mock-radio" />
                        Weekly digest
                      </span>
                    </div>
                    <div className="mock-row-between">
                      <span>Compact interface</span>
                      <span className="mock-toggle">
                        <span />
                      </span>
                    </div>
                    <div className="mock-progress">
                      <span style={{ width: '68%' }} />
                    </div>
                    <div className="mock-tags">
                      <span className="mock-tag mock-tag--success">Success</span>
                      <span className="mock-tag mock-tag--warning">Warning</span>
                      <span className="mock-tag mock-tag--danger">Danger</span>
                      <span className="mock-tag mock-tag--info">Info</span>
                    </div>
                    <div className="mock-buttons">
                      <span className="mock-btn mock-btn--primary">Save changes</span>
                      <span className="mock-btn mock-btn--secondary">Secondary</span>
                      <span className="mock-btn mock-btn--outline">Cancel</span>
                      <span className="mock-btn mock-btn--danger">Delete</span>
                      <span className="mock-btn mock-btn--disabled">Disabled</span>
                    </div>
                  </div>
                </div>

                <div className="mock-tabs">
                  <span className="mock-tab is-active">Overview</span>
                  <span className="mock-tab">Activity</span>
                  <span className="mock-tab">Team</span>
                  <span className="mock-tab">Billing</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mock-dialog">
          <div className="mock-dialog__head">
            <span>Confirm changes</span>
            <span className="mock-dialog__x">×</span>
          </div>
          <p className="mock-dialog__text">
            Dialogs use the surface, border and text roles over the page ground.
          </p>
          <div className="mock-input mock-input--focus">hello@palette.app</div>
          <div className="mock-dialog__error">Please confirm your email address.</div>
          <div className="mock-dialog__actions">
            <span className="mock-btn mock-btn--outline">Cancel</span>
            <span className="mock-btn mock-btn--primary">Confirm</span>
          </div>
        </div>
      </div>
    </div>
  );
}
