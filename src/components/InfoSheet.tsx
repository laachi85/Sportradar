import { useEffect, useRef, type ReactNode } from 'react';
import { useSheetDrag } from './EventSheet';

/** 17:04 Laachi: a magyarázó szöveg alulról nyíló lapon jelenik meg, mint a részletlap (lehúzással, háttérre koppintva, Esc-re zár). */
export function InfoSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const drag = useSheetDrag(ref, onClose);
  return (
    <dialog ref={ref} className="sheet info-sheet" aria-labelledby="info-sheet-title" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && (
        <div className="sheet-in">
          <header className="is-head" {...drag}>
            <div className="grab" aria-hidden="true" />
            <h2 id="info-sheet-title">{title}</h2>
            <button type="button" className="sh-x vh-f" onClick={onClose}>Bezárás</button>
          </header>
          <div className="is-body">{children}</div>
        </div>
      )}
    </dialog>
  );
}
