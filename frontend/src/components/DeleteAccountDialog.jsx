import React, { useEffect, useState } from 'react';
import { deleteMyAccount } from '../services/api';
import { useLang } from '../i18n';

// "Are you sure?" box before deleting an account for good.
// role: "worker" | "shopkeeper"; onDeleted() runs after the account is gone.
const DeleteAccountDialog = ({ role, onCancel, onDeleted }) => {
  const { t, errorText } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Escape closes the box
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onCancel();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const handleDelete = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteMyAccount(role);
      onDeleted();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4"
      onClick={() => !busy && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-100 flex items-center justify-center text-2xl">⚠️</div>
        <h2 id="delete-account-title" className="text-xl font-extrabold text-gray-900 text-center mb-2">
          {t('delete.title')}
        </h2>
        <p className="text-sm text-gray-600 text-center mb-6">
          {role === 'worker' ? t('delete.workerText') : t('delete.shopText')}
        </p>

        {error && (
          <p className="mb-4 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{error}</p>
        )}

        <button
          onClick={handleDelete}
          disabled={busy}
          className="w-full py-3.5 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-60"
        >
          {busy ? t('delete.deleting') : t('delete.confirm')}
        </button>
        <button
          onClick={onCancel}
          disabled={busy}
          className="w-full mt-2 py-3 rounded-2xl text-sm font-bold text-gray-500 hover:text-purple-600"
        >
          {t('delete.keep')}
        </button>
      </div>
    </div>
  );
};

export default DeleteAccountDialog;
