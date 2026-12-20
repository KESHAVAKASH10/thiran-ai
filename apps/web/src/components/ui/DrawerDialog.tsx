import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface DrawerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: 'right' | 'left' | 'bottom' | 'center';
  closeLabel?: string;
  children: React.ReactNode;
}

export function DrawerDialog({
  open,
  onOpenChange,
  title,
  description,
  side = 'right',
  closeLabel = 'Close',
  children,
}: DrawerDialogProps) {
  const positionClasses =
    side === 'right'
      ? 'fixed inset-y-0 right-0 z-50 w-full max-w-md border-l'
      : side === 'left'
        ? 'fixed inset-y-0 left-0 z-50 w-full max-w-xs border-r'
        : side === 'bottom'
          ? 'fixed inset-x-0 bottom-0 z-50 max-h-[85vh] rounded-t-3xl border-t'
          : 'fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs" />
        <DialogPrimitive.Content
          className={cn(
            positionClasses,
            'flex flex-col border-[var(--border)] bg-[var(--bg)] text-[var(--text)] shadow-2xl outline-none'
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-display-heading text-lg font-bold text-[var(--text)]">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-[var(--text-muted)]">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:opacity-85 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
