import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** A native modal dialog, so focus, Escape and screen readers work without extra code. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className={wide ? "sheet wide" : "sheet"} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => event.target === dialog.current && onClose()}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Close"><CloseIcon /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
