import { Modal } from './Modal';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ title, message, confirmLabel, danger, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <Modal title={title} onClose={onCancel} size="sm" testId="confirm-modal">
      <p className="confirm-message" data-testid="confirm-message">
        {message}
      </p>
      <div className="modal__actions">
        <button type="button" className="btn" onClick={onCancel} data-autofocus data-testid="confirm-cancel">
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${danger ? 'btn--danger' : ''}`}
          onClick={onConfirm}
          data-testid="confirm-accept"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
