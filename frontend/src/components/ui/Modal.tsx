import { useEffect, useRef, type ReactNode } from 'react';

/** Native <dialog>: focus trap, Escape and backdrop come from the browser. Render it only while open. */
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-full max-w-md rounded-2xl border border-line bg-paper p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="p-6">
        <h2 id="modal-title" className="text-lg font-semibold">{title}</h2>
        <div className="mt-3 text-sm text-sub">{children}</div>
      </div>
    </dialog>
  );
}
