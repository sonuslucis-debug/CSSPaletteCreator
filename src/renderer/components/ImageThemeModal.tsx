import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { parseColourValue } from '../../shared/colour';
import { generatePaletteFromAnchor, type Scheme } from '../../shared/harmony';
import { extractDominantColour, sampleImagePixel } from '../../shared/image';
import { mergeLockedRoles, uniqueVariationName } from '../../shared/project';
import {
  CONVENTION_IDS,
  CONVENTION_META,
  ROLE_KEYS,
  ROLE_META,
  type ConventionId,
  type ImageThemeResult,
  type ImageThemeSource,
  type Palette,
  type Project,
  type ResolvedKind,
  type RoleKey,
} from '../../shared/types';
import { Modal } from './Modal';

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const SAMPLE_MAX_WIDTH = 800;
const SAMPLE_MAX_HEIGHT = 560;
const STAGE_MAX_WIDTH = 460;
const STAGE_MAX_HEIGHT = 330;

interface LoadedImage {
  fileName: string;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  imageData: ImageData;
}

interface ImageThemeModalProps {
  project: Project;
  activeName: string;
  activeKind: ResolvedKind;
  activePalette: Palette;
  activeLockedRoles: RoleKey[];
  scheme: Scheme;
  initialConvention: ConventionId;
  onApply: (result: ImageThemeResult) => void;
  onClose: () => void;
}

/** FNV-1a style string hash used to keep the supporting-colour preview stable while editing. */
function stableSeed(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function ImageThemeModal({
  project,
  activeName,
  activeKind,
  activePalette,
  activeLockedRoles,
  scheme,
  initialConvention,
  onApply,
  onClose,
}: ImageThemeModalProps) {
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; hex: string | null } | null>(null);
  const [anchorHex, setAnchorHex] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<ImageThemeSource>('image');
  const [autoDominant, setAutoDominant] = useState(true);
  const [dominantShare, setDominantShare] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleNotice, setSampleNotice] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [colourDraft, setColourDraft] = useState('');
  const [colourError, setColourError] = useState<string | null>(null);
  const [convention, setConvention] = useState<ConventionId>(initialConvention);
  const [mode, setMode] = useState<'new' | 'active'>('new');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const loadTokenRef = useRef(0);
  const touchDragRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Paint the decoded sampling canvas whenever a new image is loaded.
  useEffect(() => {
    if (!loadedImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = loadedImage.width;
    canvas.height = loadedImage.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.putImageData(loadedImage.imageData, 0, 0);
  }, [loadedImage]);

  const useColourValue = useCallback((hex: string) => {
    setLoadedImage(null);
    setCrosshair(null);
    setSelectedPoint(null);
    setHover(null);
    touchDragRef.current = null;
    setAutoDominant(false);
    setDominantShare(null);
    setSampleNotice(null);
    setAnchorHex(hex);
    setSourceKind('colour');
    setError(null);
    setColourError(null);
    setColourDraft(hex);
  }, []);

  const loadFile = useCallback(async (file: File) => {
    const token = ++loadTokenRef.current;
    setError(null);
    setSampleNotice(null);

    const looksLikeImage =
      (file.type && file.type.startsWith('image/')) ||
      /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
    if (!looksLikeImage) {
      setError('That file is not an image. Choose a PNG, JPEG, WebP, GIF or BMP file.');
      return;
    }
    if (file.size === 0) {
      setError('That image file is empty.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That image is larger than 25 MB. Choose a smaller file.');
      return;
    }

    setBusy(true);
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      if (!bitmap.width || !bitmap.height) throw new Error('Image has no dimensions.');

      const scale = Math.min(1, SAMPLE_MAX_WIDTH / bitmap.width, SAMPLE_MAX_HEIGHT / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = width;
      sourceCanvas.height = height;
      const context = sourceCanvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas 2D context unavailable.');
      context.clearRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      const imageData = context.getImageData(0, 0, width, height);

      const dominant = extractDominantColour(imageData);
      if (!dominant) {
        if (mountedRef.current && loadTokenRef.current === token) {
          setError('That image is fully transparent, so there is no colour to sample.');
        }
        return;
      }
      if (!mountedRef.current || loadTokenRef.current !== token) return;

      const nextImage: LoadedImage = {
        fileName: file.name?.trim() || 'Pasted image',
        originalWidth: bitmap.width,
        originalHeight: bitmap.height,
        width,
        height,
        imageData,
      };
      setLoadedImage(nextImage);
      const dominantPoint = { x: dominant.x, y: dominant.y };
      setSelectedPoint(dominantPoint);
      setCrosshair(dominantPoint);
      setHover(null);
      touchDragRef.current = null;
      setAutoDominant(true);
      setSourceKind('image');
      setAnchorHex(dominant.hex);
      setDominantShare(dominant.share);
      setColourError(null);
      setSampleNotice(null);
    } catch {
      if (mountedRef.current && loadTokenRef.current === token) {
        setError('That image could not be read. Try a PNG, JPEG, WebP, GIF or BMP file.');
      }
    } finally {
      bitmap?.close?.();
      if (mountedRef.current && loadTokenRef.current === token) setBusy(false);
    }
  }, []);

  // Paste an image (or a colour value when focus is outside a text field) while this modal is open.
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (items) {
        for (let index = 0; index < items.length; index += 1) {
          const item = items[index];
          if (item && item.kind === 'file' && item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              void loadFile(file);
              return;
            }
          }
        }
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const editing = tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);
      if (!editing) {
        const text = event.clipboardData?.getData('text/plain') ?? '';
        const parsed = parseColourValue(text);
        if (parsed) {
          event.preventDefault();
          useColourValue(parsed);
        }
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [loadFile, useColourValue]);

  const previewPalette: Palette | null = useMemo(() => {
    if (!anchorHex) return null;
    return generatePaletteFromAnchor(convention, anchorHex, {
      seed: stableSeed(`${anchorHex}:${convention}:${scheme}`),
      scheme,
    });
  }, [anchorHex, convention, scheme]);

  // When applying to the active tab, show locked swatches keeping their current colours.
  const effectivePalette: Palette | null = useMemo(() => {
    if (!previewPalette) return null;
    return mode === 'active' && activeLockedRoles.length > 0
      ? mergeLockedRoles(activePalette, previewPalette, activeLockedRoles)
      : previewPalette;
  }, [previewPalette, mode, activePalette, activeLockedRoles]);

  const suggestedName = useMemo(
    () => uniqueVariationName(project, sourceKind === 'image' ? 'Image' : 'Swatch'),
    [project, sourceKind],
  );

  const displaySize = useMemo(() => {
    if (!loadedImage) return null;
    const scale = Math.min(STAGE_MAX_WIDTH / loadedImage.width, STAGE_MAX_HEIGHT / loadedImage.height);
    return {
      width: Math.max(1, Math.round(loadedImage.width * scale)),
      height: Math.max(1, Math.round(loadedImage.height * scale)),
    };
  }, [loadedImage]);

  const handleChooseFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void loadFile(file);
  };

  const handleDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  };

  const handleDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void loadFile(file);
  };

  const handleAutoToggle = (checked: boolean) => {
    setAutoDominant(checked);
    if (checked && loadedImage) {
      const dominant = extractDominantColour(loadedImage.imageData);
      if (dominant) {
        const dominantPoint = { x: dominant.x, y: dominant.y };
        setAnchorHex(dominant.hex);
        setSelectedPoint(dominantPoint);
        setCrosshair(dominantPoint);
        setHover(null);
        setSourceKind('image');
        setDominantShare(dominant.share);
        setSampleNotice(null);
        setError(null);
      }
    } else if (!checked) {
      // Keep the current selection; snap the crosshair back to the selected pixel.
      setHover(null);
      if (selectedPoint) setCrosshair(selectedPoint);
    }
  };

  const pointFromPointer = (event: ReactPointerEvent<HTMLDivElement>): { x: number; y: number } | null => {
    const image = loadedImage;
    const wrap = wrapRef.current;
    if (!image || !wrap) return null;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const relY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    return {
      x: Math.min(image.width - 1, Math.floor(relX * image.width)),
      y: Math.min(image.height - 1, Math.floor(relY * image.height)),
    };
  };

  const sampleAt = (point: { x: number; y: number }): string | null => {
    const image = loadedImage;
    return image ? sampleImagePixel(image.imageData, point.x, point.y) : null;
  };

  /** Moves the crosshair and previews the hovered pixel WITHOUT changing the selected anchor. */
  const previewPointerAt = (point: { x: number; y: number }): string | null => {
    const sampled = sampleAt(point);
    setCrosshair(point);
    setHover({ ...point, hex: sampled });
    return sampled;
  };

  /** Commits the colour under the crosshair to the anchor (only called on click / touch release). */
  const commitSelection = (point: { x: number; y: number }, sampled: string | null) => {
    setCrosshair(point);
    setHover(null);
    if (!sampled) {
      setSampleNotice('Transparent pixel — click a coloured area to select.');
      return;
    }
    setAnchorHex(sampled);
    setSourceKind('image');
    setSelectedPoint(point);
    setAutoDominant(false);
    setDominantShare(null);
    setSampleNotice(null);
    setError(null);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const point = pointFromPointer(event);
    if (!point) return;
    previewPointerAt(point);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointFromPointer(event);
    if (!point) return;

    if (event.pointerType === 'mouse') {
      // Mouse: click immediately selects the colour under the crosshair.
      commitSelection(point, previewPointerAt(point));
      return;
    }

    // Touch / pen: drag to aim (preview only), then release to select.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    touchDragRef.current = event.pointerId;
    previewPointerAt(point);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (touchDragRef.current !== event.pointerId) return;
    touchDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const point = pointFromPointer(event);
    if (!point) return;
    commitSelection(point, sampleAt(point));
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (touchDragRef.current !== event.pointerId) return;
    touchDragRef.current = null;
    setHover(null);
    if (selectedPoint) setCrosshair(selectedPoint);
  };

  const handlePointerLeave = () => {
    if (touchDragRef.current !== null) return;
    setHover(null);
    setSampleNotice(null);
    if (selectedPoint) setCrosshair(selectedPoint);
  };

  const handleColourUse = () => {
    const parsed = parseColourValue(colourDraft);
    if (!parsed) {
      setColourError('Enter a valid colour, e.g. #e85a1e, rgb(232, 90, 30) or hsl(24, 82%, 51%).');
      return;
    }
    useColourValue(parsed);
  };

  const handleApply = () => {
    if (!effectivePalette || !anchorHex) return;
    onApply({ palette: effectivePalette, mode, convention, sourceKind, anchorHex });
  };

  const applyHint =
    mode === 'new'
      ? 'Creates a new custom variation tab and makes it active.'
      : activeKind === 'base'
        ? 'Replaces Base; auto Light and Dark will follow.'
        : activeKind === 'custom'
          ? `Replaces the palette in “${activeName}”.`
          : `Detaches the auto “${activeName}” tab into a Custom snapshot.`;
  const activeLockHint =
    mode === 'active' && activeLockedRoles.length > 0
      ? ` Locked swatches kept: ${activeLockedRoles.map((role) => ROLE_META[role].label).join(', ')}.`
      : '';

  const modeHint = loadedImage
    ? autoDominant
      ? `Dominant colour taken from the most frequent pixels${dominantShare !== null ? ` (${Math.round(dominantShare * 100)}% of sampled pixels)` : ''}. Hover to preview a pixel and click to select it.`
      : 'Crosshair mode: hover to preview the colour under the crosshair, then click to select it.'
    : 'Choose an image, drop it here or paste from the clipboard (Ctrl+V). Flat colour swatches work too.';
  const hintText = hover
    ? hover.hex
      ? `Crosshair preview ${hover.hex} — click to select this colour.`
      : 'Crosshair is over a transparent pixel — move to a coloured area to select.'
    : modeHint;

  const crosshairStyle = crosshair
    ? ({
        '--cross-x': `${((crosshair.x + 0.5) / (loadedImage?.width ?? 1)) * 100}%`,
        '--cross-y': `${((crosshair.y + 0.5) / (loadedImage?.height ?? 1)) * 100}%`,
        '--sample-color': hover?.hex ?? anchorHex ?? '#ffffff',
      } as CSSProperties)
    : undefined;

  return (
    <Modal title="Create from image or swatch" onClose={onClose} size="xl" testId="image-tool-modal">
      {error ? (
        <div className="callout callout--danger image-tool-error" role="alert" data-testid="image-error">
          {error}
        </div>
      ) : null}

      <div className="image-tool-grid">
        <div
          className="image-sampler"
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="image-sampler__bar">
            <button
              type="button"
              className="btn btn--sm"
              onClick={handleChooseFile}
              disabled={busy}
              data-autofocus
              data-testid="choose-image-button"
            >
              {busy ? 'Reading image…' : loadedImage ? 'Choose Another…' : 'Choose Image…'}
            </button>
            <label
              className={`auto-dominant${loadedImage ? '' : ' is-disabled'}`}
              title={
                loadedImage
                  ? 'Automatically pick the most frequent colour in the image'
                  : 'Load an image to extract its dominant colour'
              }
            >
              <input
                type="checkbox"
                checked={autoDominant && Boolean(loadedImage)}
                disabled={!loadedImage || busy}
                onChange={(event) => handleAutoToggle(event.target.checked)}
                data-testid="auto-dominant-checkbox"
              />
              <span>Auto dominant colour</span>
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            className="u-hidden"
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp"
            onChange={handleFileInputChange}
            aria-label="Choose an image file"
            data-testid="image-file-input"
          />

          {loadedImage && displaySize ? (
            <>
              <div className={`image-stage${dragOver ? ' is-over' : ''}`} data-testid="image-stage">
                <div
                  ref={wrapRef}
                  className="image-canvas-wrap"
                  style={{ width: displaySize.width, height: displaySize.height }}
                  data-testid="image-canvas-wrap"
                  onPointerMove={handlePointerMove}
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  onPointerLeave={handlePointerLeave}
                >
                  <canvas
                    ref={canvasRef}
                    className="image-sample-canvas"
                    data-testid="image-canvas"
                    role="img"
                    aria-label={`Image being sampled: ${loadedImage.fileName}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      imageRendering:
                        loadedImage.width <= 32 || loadedImage.height <= 32 ? 'pixelated' : 'auto',
                    }}
                  />
                  {crosshair ? (
                    <div
                      className="sample-crosshair"
                      style={crosshairStyle}
                      aria-hidden="true"
                      data-testid="sample-crosshair"
                    >
                      <span className="crosshair-line crosshair-line--v" />
                      <span className="crosshair-line crosshair-line--h" />
                      <span className="crosshair-target" />
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="image-meta">
                <span data-testid="image-meta">
                  {loadedImage.fileName} · {loadedImage.originalWidth}×{loadedImage.originalHeight} px
                </span>
                <span
                  className={`tag ${autoDominant ? 'tag--info' : 'tag--warning'}`}
                  data-testid="sample-mode-tag"
                >
                  {autoDominant ? 'Auto dominant' : 'Manual crosshair'}
                </span>
              </div>
            </>
          ) : (
            <div className="image-stage">
              <div
                className={`image-dropzone dropzone${dragOver ? ' is-over' : ''}`}
                data-testid="image-dropzone"
              >
                <div className="dropzone__heading">Drop an image or colour swatch here</div>
                <div className="dropzone__hint">
                  PNG, JPEG, WebP, GIF or BMP · or paste an image with Ctrl+V
                </div>
                <div className="dropzone__hint">
                  Images stay on this device and are never uploaded.
                </div>
              </div>
            </div>
          )}

          <p className="hint" data-testid="image-hint">
            {hintText}
          </p>
          {sampleNotice ? (
            <p className="field-error" role="status" data-testid="sample-notice">
              {sampleNotice}
            </p>
          ) : null}

          <div className="image-colour-row">
            <label className="control__label" htmlFor="image-colour-input">
              Or enter / paste a flat colour
            </label>
            <div className="image-colour-controls">
              <input
                id="image-colour-input"
                type="text"
                value={colourDraft}
                onChange={(event) => {
                  setColourDraft(event.target.value);
                  setColourError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleColourUse();
                  }
                }}
                placeholder="#e85a1e · rgb(232, 90, 30) · hsl(24, 82%, 51%)"
                aria-label="Colour value"
                aria-invalid={colourError !== null}
                spellCheck={false}
                autoComplete="off"
                data-testid="colour-text-input"
              />
              <button
                type="button"
                className="btn btn--sm"
                onClick={handleColourUse}
                data-testid="use-colour-button"
              >
                Use colour
              </button>
            </div>
            {colourError ? (
              <p className="field-error" role="alert" data-testid="colour-input-error">
                {colourError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="image-preview">
          <div className="anchor-readout" data-testid="anchor-readout">
            <span
              className="anchor-swatch"
              data-testid="anchor-swatch"
              style={{ backgroundColor: anchorHex ?? 'transparent' }}
            />
            <div className="anchor-readout__text">
              <span className="control__label">Anchor → Primary (exact)</span>
              <code className="anchor-hex" data-testid="anchor-hex">
                {anchorHex ?? 'No colour selected yet'}
              </code>
            </div>
          </div>

          <div className="control">
            <label className="control__label" htmlFor="image-convention-select">
              Colour convention
            </label>
            <select
              id="image-convention-select"
              value={convention}
              onChange={(event) => setConvention(event.target.value as ConventionId)}
              aria-label="Image colour convention"
              data-testid="image-convention-select"
            >
              {CONVENTION_IDS.map((id) => (
                <option key={id} value={id}>
                  {CONVENTION_META[id].label}
                </option>
              ))}
            </select>
          </div>
          <p className="hint" data-testid="image-convention-description">
            {CONVENTION_META[convention].description}
          </p>

          <div className="image-preview__head">
            <span className="control__label">Palette preview</span>
            <span className="hint">
              {effectivePalette ? `${CONVENTION_META[convention].label} · ${scheme} ground` : 'Select a colour'}
            </span>
          </div>
          <div className="image-preview__roles" data-testid="image-preview-roles" aria-live="polite">
            {ROLE_KEYS.map((role) => {
              const lockedHere = mode === 'active' && activeLockedRoles.includes(role);
              return (
                <div
                  key={role}
                  className={`preview-role${role === 'primary' ? ' is-primary' : ''}`}
                  data-testid={`image-preview-role-${role}`}
                >
                  <span
                    className="preview-role__swatch"
                    data-testid={`image-preview-swatch-${role}`}
                    style={{ backgroundColor: effectivePalette ? effectivePalette[role] : 'transparent' }}
                  />
                  <span className="preview-role__name">{ROLE_META[role].label}</span>
                  <span
                    className={`preview-role__exact${lockedHere ? ' is-locked' : ''}`}
                    data-testid={role === 'primary' ? 'image-preview-primary-tag' : undefined}
                  >
                    {lockedHere ? 'Locked' : role === 'primary' && effectivePalette ? 'Exact' : ''}
                  </span>
                  <code className="preview-role__hex" data-testid={`image-preview-hex-${role}`}>
                    {effectivePalette ? effectivePalette[role] : '—'}
                  </code>
                </div>
              );
            })}
          </div>

          <div className="image-apply">
            <span className="control__label">Apply palette</span>
            <div className="choice image-apply__choice" role="radiogroup" aria-label="Apply palette as">
              <label>
                <input
                  type="radio"
                  name="image-apply-mode"
                  checked={mode === 'new'}
                  onChange={() => setMode('new')}
                  data-testid="image-mode-new"
                />
                <span>New variation ({suggestedName})</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="image-apply-mode"
                  checked={mode === 'active'}
                  onChange={() => setMode('active')}
                  data-testid="image-mode-active"
                />
                <span>Apply to “{activeName}”</span>
              </label>
            </div>
            <p className="hint" data-testid="image-apply-hint">
              {applyHint}
              {activeLockHint}
            </p>
          </div>
        </div>
      </div>

      <div className="modal__actions">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleApply}
          disabled={!previewPalette || busy}
          data-testid="image-apply-button"
        >
          {mode === 'new' ? `Add “${suggestedName}”` : `Apply to ${activeName}`}
        </button>
      </div>
    </Modal>
  );
}
