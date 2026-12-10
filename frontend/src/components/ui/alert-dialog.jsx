import { cloneElement, createContext, isValidElement, useContext, useEffect, useState } from 'react';
import { Button } from './button';

const AlertDialogContext = createContext(null);

export function AlertDialog({ open, onOpenChange, children }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;

  const setOpen = (next) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <AlertDialogContext.Provider value={{ isOpen, setOpen }}>
      {children}
    </AlertDialogContext.Provider>
  );
}

export function AlertDialogTrigger({ render, children }) {
  const ctx = useContext(AlertDialogContext);
  const handleClick = () => ctx?.setOpen(true);

  if (render && isValidElement(render)) {
    return cloneElement(render, {
      onClick: (e) => {
        render.props.onClick?.(e);
        handleClick();
      },
    });
  }

  return (
    <span onClick={handleClick} className="inline-flex">
      {children}
    </span>
  );
}

export function AlertDialogContent({ className = '', children }) {
  const ctx = useContext(AlertDialogContext);
  if (!ctx?.isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-[1px]"
      onClick={() => ctx.setOpen(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl ${className}`}
      >
        {children}
      </div>
    </div>
  );
}

export function AlertDialogHeader({ className = '', children }) {
  return <div className={`space-y-1.5 text-left ${className}`}>{children}</div>;
}

export function AlertDialogTitle({ className = '', children }) {
  return <h2 className={`text-base font-bold text-slate-900 ${className}`}>{children}</h2>;
}

export function AlertDialogDescription({ className = '', children }) {
  return <p className={`text-xs leading-relaxed text-slate-600 ${className}`}>{children}</p>;
}

export function AlertDialogFooter({ className = '', children }) {
  return <div className={`flex flex-col-reverse gap-2 sm:flex-row sm:justify-end ${className}`}>{children}</div>;
}

export function AlertDialogCancel({ className = '', onClick, children }) {
  const ctx = useContext(AlertDialogContext);
  return (
    <Button
      variant="outline"
      className={className}
      onClick={(e) => {
        onClick?.(e);
        ctx?.setOpen(false);
      }}
    >
      {children}
    </Button>
  );
}

export function AlertDialogAction({ variant = 'default', className = '', onClick, disabled, children }) {
  const ctx = useContext(AlertDialogContext);
  return (
    <Button
      variant={variant}
      disabled={disabled}
      className={className}
      onClick={async (e) => {
        await onClick?.(e);
        ctx?.setOpen(false);
      }}
    >
      {children}
    </Button>
  );
}
