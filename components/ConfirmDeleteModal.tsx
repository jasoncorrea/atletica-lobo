import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X, Trash2 } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  itemName: string;
  description?: string;
  confirmLabel?: string;
  isLoading?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title,
  itemName,
  description,
  confirmLabel = 'Sim, Excluir',
  isLoading = false,
  error = null,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isLoading && onCancel()}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] sm:w-full max-w-md bg-white rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl z-[160] overflow-hidden border border-zinc-100"
          >
            <div className="p-6 sm:p-7 pb-4 flex items-center justify-between border-b border-zinc-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3
                    id="confirm-delete-title"
                    className="text-lg font-black tracking-tight text-zinc-900 leading-tight"
                  >
                    {title}
                  </h3>
                  <span className="text-xs font-bold uppercase text-zinc-500 tracking-wider">
                    Ação irreversível
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isLoading && onCancel()}
                disabled={isLoading}
                aria-label="Fechar"
                className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-zinc-100 text-zinc-500 transition-colors active:scale-95 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-7 space-y-5">
              <p className="text-sm font-medium text-zinc-600 leading-relaxed">
                Tem certeza que deseja excluir{' '}
                <span className="font-black text-zinc-900 break-words">"{itemName}"</span>?
                {description ? ` ${description}` : ' Esta ação não pode ser desfeita.'}
              </p>

              {error && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {error}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isLoading}
                  className="flex-1 min-h-[44px] px-4 py-3 rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-700 font-black text-xs uppercase tracking-widest hover:bg-zinc-100 active:scale-95 transition-all disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={isLoading}
                  className="flex-1 min-h-[44px] px-4 py-3 rounded-2xl bg-red-600 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-red-600/20 hover:bg-red-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>{isLoading ? 'Excluindo...' : confirmLabel}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
