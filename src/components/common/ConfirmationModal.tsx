import React, { useState } from 'react';
import { Modal } from './Modal';
import { AlertTriangle, Trash2, CheckCircle, Info } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void> | void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary' | 'success';
  requireReason?: boolean;
  reasonPlaceholder?: string;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Konfirmasi',
  cancelText = 'Batal',
  variant = 'danger',
  requireReason = false,
  reasonPlaceholder = 'Tuliskan alasan tindakan ini...'
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    if (requireReason && !reason.trim()) {
      setError('Alasan wajib diisi untuk melakukan tindakan ini.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onConfirm(reason);
      setReason('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat memproses tindakan.');
    } finally {
      setSubmitting(false);
    }
  };

  const colors = {
    danger: {
      btn: 'bg-rose-600 hover:bg-rose-700 text-white',
      icon: <Trash2 className="w-6 h-6 text-rose-600" />,
      bgIcon: 'bg-rose-50'
    },
    warning: {
      btn: 'bg-amber-600 hover:bg-amber-700 text-white',
      icon: <AlertTriangle className="w-6 h-6 text-amber-600" />,
      bgIcon: 'bg-amber-50'
    },
    primary: {
      btn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
      icon: <Info className="w-6 h-6 text-indigo-600" />,
      bgIcon: 'bg-indigo-50'
    },
    success: {
      btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      icon: <CheckCircle className="w-6 h-6 text-emerald-600" />,
      bgIcon: 'bg-emerald-50'
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="md">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl shrink-0 ${colors[variant].bgIcon}`}>
            {colors[variant].icon}
          </div>
          <div>
            <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
          </div>
        </div>

        {requireReason && (
          <div className="mt-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Alasan Tindakan <span className="text-rose-500">* (Wajib dicatat di Audit Log)</span>
            </label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={3}
              placeholder={reasonPlaceholder}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
            />
            {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 mt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`px-4 py-2 text-sm font-medium rounded-xl shadow-sm transition-colors disabled:opacity-50 flex items-center gap-2 ${colors[variant].btn}`}
          >
            {submitting ? 'Memproses...' : confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};
