import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../lib/useModalFocus';
import AiConfigForm from './AiConfigForm';
import type { AiConfig } from './aiConfig';
import styles from './Ai.module.css';

interface AiConfigDialogProps {
  initial: AiConfig;
  onSave: (config: AiConfig) => boolean;
  onClose: () => void;
}

export default function AiConfigDialog({ initial, onSave, onClose }: AiConfigDialogProps) {
  const headingId = useId();
  const { dialogRef, handleKeyDown } = useModalFocus();

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [onClose]);

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${styles.configDialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.dialogHeader}>
          <div>
            <p className={styles.dialogEyebrow}>AI · 接口</p>
            <h2 id={headingId} className={styles.dialogTitle}>
              接口设置
            </h2>
          </div>
          <button type="button" className={styles.closeButton} aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>
        <AiConfigForm initial={initial} canCancel onSave={onSave} onCancel={onClose} />
      </div>
    </div>,
    document.body,
  );
}
