import { useEffect, useId, useRef, type ReactNode } from 'react';

const isOutside = (e: PointerEvent, dialog: HTMLDialogElement) => {
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};

/** Native <dialog>: focus trap, Escape and backdrop come from the browser. Render it only while open. */
export default function Modal({
  title,
  onClose,
  dismissible = true,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  dismissible?: boolean;
  /** For content with code or long values. */
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  // Fallback for browsers without native <dialog closedby="any"> (Safari): require both down + up outside the box
  useEffect(() => {
    const d = ref.current;
    if (!d || !dismissible || 'closedBy' in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => { pressedOutside = isOutside(e, d); };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e, d)) d.close();
      pressedOutside = false;
    };
    d.addEventListener('pointerdown', onDown);
    d.addEventListener('pointerup', onUp);
    return () => {
      d.removeEventListener('pointerdown', onDown);
      d.removeEventListener('pointerup', onUp);
    };
  }, [dismissible]);

  const dialogAttrs = { closedby: dismissible ? 'any' : 'none' } as Record<string, string>;

  return (
    <dialog
      ref={ref}
      {...dialogAttrs}
      aria-labelledby={titleId}
      onCancel={(e) => { if (!dismissible) e.preventDefault(); }}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-2xl' : 'max-w-md'} rounded-2xl border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/45`}
    >
      <div className="p-6">
        <h1 id={titleId} className="text-lg font-semibold text-ink">{title}</h1>
        <div className="mt-3 text-sm text-sub">{children}</div>
      </div>
    </dialog>
  );
}
