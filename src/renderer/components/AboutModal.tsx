import type { AppInfo } from '../../shared/types';
import { Modal } from './Modal';

export function AboutModal({ appInfo, onClose }: { appInfo: AppInfo | null; onClose: () => void }) {
  const version = appInfo?.version ?? '1.2.1';
  return (
    <Modal title="About CSS Palette Creator" onClose={onClose} size="sm" testId="about-modal">
      <div className="about">
        <img className="about__logo" src="./css_palette_creator_logo.png" alt="CSS Palette Creator logo" />
        <div>
          <p className="about__name">CSS Palette Creator</p>
          <p className="muted">Version {version}</p>
        </div>
      </div>
      <p className="about__text">
        Create CSS colour palettes from scratch, randomise them with colour conventions, rotate every hue around
        the wheel, compare saved variations and export ready-to-use CSS custom properties.
      </p>
      <dl className="about__credits">
        <dt>Design and App Direction</dt>
        <dd>Sonus Lucis</dd>
        <dt>Code and Programming</dt>
        <dd>Built with DeepSeek V4.1 Flash 1214 via Opencode</dd>
        <dt>House style</dt>
        <dd>Sonus Lucis — Jupiter Light / Jupiter Dark</dd>
        <dt>Font</dt>
        <dd>Montserrat — SIL Open Font License</dd>
        <dt>Licence</dt>
        <dd>MIT © 2026 Sonus Lucis</dd>
      </dl>
      <p className="hint">
        Runs fully offline and self-contained. No accounts, telemetry or network requests. Built with Electron,
        React, Vite, Playwright and Vitest.
      </p>
      <div className="modal__actions">
        <button type="button" className="btn btn--primary" onClick={onClose} data-autofocus>
          Close
        </button>
      </div>
    </Modal>
  );
}
