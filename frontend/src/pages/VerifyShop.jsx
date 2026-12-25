import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import BillFields from '../components/BillFields';
import ShopPhotosManager from '../components/ShopPhotosManager';
import { ReasonList } from '../components/VerificationBanner';
import { submitBill } from '../services/api';
import { EMPTY_BILL, MIN_PHOTOS, validateBill, billFormData } from '../shopVerification';
import { useLang } from '../i18n';

const RENT_REASONS = [
  'name_mismatch', 'agreement_invalid', 'tenant_mismatch', 'landlord_mismatch',
  'agreement_address_mismatch', 'agreement_no_date', 'agreement_expired', 'agreement_edited',
];

const inputClass = 'w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white';

// /verify: shopkeeper uploads (or re-uploads) the electricity bill and shop photos
const VerifyShop = ({ shopkeeper, onUpdated, onSubmitted }) => {
  const { t, errorText } = useLang();
  const [bill, setBill] = useState(() => ({
    ...EMPTY_BILL,
    // After a rejection, start from the details typed last time
    company: shopkeeper.electricity_company || '',
    consumerNumber: shopkeeper.consumer_number || '',
    // The bill's name didn't match, or the agreement had a problem: most likely a rented shop
    rented: (shopkeeper.verification_reasons || []).some((code) => RENT_REASONS.includes(code)),
  }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const status = shopkeeper.verification_status;
  if (status === 'verified' || status === 'checking') return <Navigate to="/dashboard" replace />;

  const handleSubmit = async () => {
    if ((shopkeeper.photos || []).length < MIN_PHOTOS) {
      setError(t('v.photos'));
      return;
    }
    const billError = validateBill(bill);
    if (billError) {
      setError(t(billError));
      return;
    }
    setError('');
    setSaving(true);
    try {
      onSubmitted(await submitBill(billFormData(bill)));
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/dashboard" className="text-sm font-bold text-gray-400 hover:text-purple-600">
        ← {t('common.backDashboard')}
      </Link>
      <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-purple-600 mb-1">{t('verify.pageTitle')}</h1>
      <p className="text-gray-500 text-sm mb-6">{t('verify.pageSubtitle')}</p>

      {status === 'rejected' && (
        <div className="mb-4 px-5 py-4 rounded-2xl bg-red-50 border border-red-200 text-red-900">
          <p className="text-sm font-bold">⚠️ {t('verify.rejectedTitle')}</p>
          <ReasonList reasons={shopkeeper.verification_reasons} />
        </div>
      )}

      <div className="space-y-4">
        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800">{t('photos.title')}</h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-4">{t('photos.hint')}</p>
          <ShopPhotosManager shopkeeper={shopkeeper} onUpdated={onUpdated} />
        </section>

        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-800">{t('bill.title')}</h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-4">{t('bill.hint')}</p>
          <BillFields value={bill} onChange={setBill} inputClass={inputClass} />
        </section>

        {error && (
          <p className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{error}</p>
        )}
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="w-full bg-yellow-400 text-purple-900 font-bold py-4 rounded-2xl shadow-md hover:bg-yellow-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving ? t('verify.submitting') : t('verify.submit')}
        </button>
      </div>
    </main>
  );
};

export default VerifyShop;
