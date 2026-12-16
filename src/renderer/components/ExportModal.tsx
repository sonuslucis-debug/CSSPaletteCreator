import { useMemo, useState } from 'react';
import { buildExportPlan } from '../../shared/export';
import { resolveVariations, tagLabel } from '../../shared/project';
import type { PaletteApi, Project } from '../../shared/types';
import { Modal } from './Modal';

interface ExportModalProps {
  project: Project;
  api: PaletteApi | undefined;
  onClose: () => void;
}

interface ExportResult {
  folder: string;
  written: string[];
}

export function ExportModal({ project, api, onClose }: ExportModalProps) {
  const resolved = useMemo(() => resolveVariations(project), [project]);
  const allIds = useMemo(() => resolved.map((variation) => variation.id), [resolved]);
  const generatedAt = useMemo(() => new Date().toISOString(), []);
  const allPlan = useMemo(() => buildExportPlan(project, allIds, generatedAt), [project, allIds, generatedAt]);
  const filenameById = useMemo(
    () => new Map(allPlan.map((item) => [item.variation.id, item.filename])),
    [allPlan],
  );

  const [selected, setSelected] = useState<Set<string>>(() => new Set(allIds));
  const [folder, setFolder] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overwrite, setOverwrite] = useState<string[] | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);

  const orderedSelected = allIds.filter((id) => selected.has(id));
  const plan = useMemo(
    () => buildExportPlan(project, orderedSelected, generatedAt),
    [project, orderedSelected, generatedAt],
  );

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
    setError(null);
    setOverwrite(null);
    setResult(null);
  };

  const selectAll = () => {
    setSelected(new Set(allIds));
    setError(null);
    setOverwrite(null);
  };

  const selectNone = () => {
    setSelected(new Set());
    setError(null);
    setOverwrite(null);
  };

  const chooseFolder = async () => {
    if (!api) return;
    const response = await api.chooseExportFolder();
    if ('error' in response) {
      setFolderError(response.error);
      return;
    }
    if (response.canceled) return;
    setFolder(response.folder);
    setFolderError(null);
    setError(null);
    setOverwrite(null);
    setResult(null);
  };

  const runExport = async (allowOverwrite: boolean) => {
    if (!api) {
      setError('The desktop bridge is unavailable.');
      return;
    }
    if (plan.length === 0) {
      setError('Select at least one variation to export.');
      return;
    }
    if (!folder) {
      setFolderError('Choose an export folder first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const files = plan.map(({ filename, content }) => ({ filename, content }));
      const response = await api.exportCss(folder, files, allowOverwrite);
      if ('needsConfirm' in response) {
        setOverwrite(response.existing);
        setResult(null);
      } else if (response.ok) {
        setOverwrite(null);
        setResult({ folder, written: response.written });
      } else {
        setOverwrite(null);
        setError(response.error);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  };

  const openResultFolder = async () => {
    if (!api || !result) return;
    const response = await api.openFolder(result.folder);
    if (!response.ok) setError(response.error ?? 'Could not open the export folder.');
  };

  if (result) {
    return (
      <Modal title="Export CSS" onClose={onClose} size="lg" testId="export-modal">
        <div className="export-success" data-testid="export-success">
          <div className="callout callout--sage">
            <strong>Export complete</strong>
            <span>
              {result.written.length} CSS {result.written.length === 1 ? 'file' : 'files'} written to{' '}
              <span className="export-success__folder">{result.folder}</span>
            </span>
          </div>
          <ul className="export-result-list">
            {result.written.map((filename) => (
              <li key={filename}>
                <code>{filename}</code>
              </li>
            ))}
          </ul>
          {error ? (
            <div className="callout callout--danger export-error" role="alert">
              {error}
            </div>
          ) : null}
          <div className="modal__actions">
            <button type="button" className="btn" onClick={() => void openResultFolder()} data-testid="open-export-folder">
              Open Folder
            </button>
            <button type="button" className="btn btn--primary" onClick={onClose} data-autofocus data-testid="export-done">
              Close
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Export CSS" onClose={onClose} size="lg" testId="export-modal">
      <p className="hint">
        Writes one <code>.css</code> file per selected variation using <code>:root</code> CSS custom properties.
      </p>
      {error ? (
        <div className="callout callout--danger export-error" role="alert" data-testid="export-error">
          {error}
        </div>
      ) : null}

      <fieldset className="export-section">
        <legend className="control__label">
          Variations <span className="muted">({selected.size} of {allIds.length} selected)</span>
        </legend>
        <div className="export-select-all">
          <button type="button" className="btn btn--sm" onClick={selectAll} disabled={selected.size === allIds.length}>
            Select all
          </button>
          <button type="button" className="btn btn--sm" onClick={selectNone} disabled={selected.size === 0}>
            Select none
          </button>
        </div>
        <div className="export-list" role="group" aria-label="Variations to export">
          {resolved.map((variation) => {
            const checked = selected.has(variation.id);
            return (
              <label key={variation.id} className={`export-item${checked ? ' is-selected' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(variation.id)}
                  aria-label={`Export ${variation.name}`}
                  data-testid={`export-check-${variation.id}`}
                />
                <span className="export-item__name">{variation.name}</span>
                <span className={`tag tag--kind tag--${variation.kind}`}>{tagLabel(variation.kind)}</span>
                <code className="export-item__file">{filenameById.get(variation.id)}</code>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="export-section">
        <span className="control__label">Destination folder</span>
        <div className="export-folder-row">
          <button
            type="button"
            className="btn"
            onClick={() => void chooseFolder()}
            disabled={busy}
            data-autofocus
            data-testid="choose-export-folder"
          >
            Choose Folder…
          </button>
          <span
            className={`export-folder${folder ? '' : ' muted'}`}
            title={folder ?? undefined}
            data-testid="export-folder"
          >
            {folder ?? 'No folder chosen'}
          </span>
        </div>
        {folderError ? (
          <p className="field-error" role="alert" data-testid="folder-error">
            {folderError}
          </p>
        ) : null}
      </div>

      {overwrite ? (
        <div className="callout callout--paper overwrite-callout" role="alert" data-testid="overwrite-prompt">
          <strong>
            {overwrite.length} {overwrite.length === 1 ? 'file' : 'files'} already exist{overwrite.length === 1 ? 's' : ''}:
          </strong>{' '}
          <span>{overwrite.join(', ')}. Overwrite?</span>
        </div>
      ) : null}

      <div className="modal__actions">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        {overwrite ? (
          <>
            <button type="button" className="btn" onClick={() => setOverwrite(null)} disabled={busy}>
              Keep existing
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void runExport(true)}
              disabled={busy || !folder || plan.length === 0}
              data-testid="confirm-overwrite"
            >
              {busy ? 'Exporting…' : 'Overwrite & export'}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void runExport(false)}
            disabled={busy || !folder || plan.length === 0}
            data-testid="run-export"
          >
            {busy ? 'Exporting…' : `Export ${plan.length} ${plan.length === 1 ? 'file' : 'files'}`}
          </button>
        )}
      </div>
    </Modal>
  );
}
