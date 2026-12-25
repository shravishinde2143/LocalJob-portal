import React, { useState } from 'react';
import { getCurrentLocation, saveMyLocation, clearMyLocation } from '../location';
import { searchPlace } from '../services/api';
import { useLang } from '../i18n';

// "Where are you?" box for distances: GPS button, or type an area / pincode.
// origin: from distanceOrigin() (or null); onChange(savedLocation | null)
const NearMeBox = ({ origin, onChange }) => {
  const { t, errorText } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [text, setText] = useState('');

  const useGps = async () => {
    setBusy(true);
    setError('');
    try {
      const location = await getCurrentLocation();
      onChange(saveMyLocation(location));
      setShowSearch(false);
    } catch (err) {
      setError(t(err.key || 'loc.err.generic'));
      setShowSearch(true); // offer typing the area instead
    } finally {
      setBusy(false);
    }
  };

  const findPlace = async (e) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setBusy(true);
    setError('');
    try {
      const place = await searchPlace(text.trim());
      onChange(saveMyLocation({ ...place, approx: true }));
      setShowSearch(false);
      setText('');
    } catch (err) {
      setError(err.response?.status === 404 ? t('near.notFound') : errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const stop = () => {
    clearMyLocation();
    onChange(null);
  };

  const searchForm = (
    <form onSubmit={findPlace} className="flex gap-2">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('near.areaPh')}
        className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white"
      />
      <button
        type="submit"
        disabled={busy}
        className="shrink-0 px-4 rounded-xl bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 disabled:opacity-60"
      >
        {busy ? '...' : t('near.go')}
      </button>
    </form>
  );

  const linkClass = 'text-purple-600 hover:underline disabled:opacity-60';

  return (
    <div className="space-y-3">
      {origin ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-green-700">
            📍{' '}
            {origin.fromAddress
              ? t('near.usingAddress')
              : origin.approx
                ? t('near.usingPlace', { name: origin.name })
                : t('near.usingGps')}
          </p>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <button onClick={useGps} disabled={busy} className={linkClass}>
              {busy ? t('loc.finding') : origin.approx ? t('near.useExact') : t('near.update')}
            </button>
            <button onClick={() => setShowSearch((s) => !s)} className={linkClass}>
              {t('near.changeArea')}
            </button>
            {!origin.fromAddress && (
              <button onClick={stop} className="text-gray-400 hover:text-red-500">
                {t('near.stop')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              onClick={useGps}
              disabled={busy}
              className="px-5 py-3 rounded-2xl bg-yellow-400 text-purple-900 text-sm font-bold hover:bg-yellow-300 disabled:opacity-60"
            >
              {busy ? t('loc.findingLong') : `📍 ${t('loc.nearMe')}`}
            </button>
            <button onClick={() => setShowSearch((s) => !s)} className="text-sm font-bold text-purple-600 hover:underline text-left">
              {t('near.orType')}
            </button>
          </div>
          <p className="text-xs text-gray-500">{t('jobs.nearHint')}</p>
        </div>
      )}

      {showSearch && searchForm}

      {error && (
        <p className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">{error}</p>
      )}
    </div>
  );
};

export default NearMeBox;
