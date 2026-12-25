import React, { useState } from 'react';
import { getCurrentLocation, mapsLink } from '../location';
import { useLang } from '../i18n';

// "Use my current location" button for saving a shop's or job's GPS position.
// value: { lat, lng } or null
const LocationPicker = ({ value, onChange }) => {
  const { t } = useLang();
  const [finding, setFinding] = useState(false);
  // Translation key of the last error
  const [errorKey, setErrorKey] = useState('');
  const [accuracy, setAccuracy] = useState(null);

  const findLocation = async () => {
    setFinding(true);
    setErrorKey('');
    try {
      const location = await getCurrentLocation();
      setAccuracy(location.accuracy);
      onChange({ lat: location.lat, lng: location.lng });
    } catch (err) {
      setErrorKey(err.key || 'loc.err.generic');
    } finally {
      setFinding(false);
    }
  };

  return (
    <div>
      {value ? (
        <div className="p-4 rounded-xl bg-green-50 border border-green-200">
          <p className="text-sm font-bold text-green-800">📍 {t('loc.saved')}</p>
          <p className="text-xs text-green-700 mt-0.5">
            {value.lat.toFixed(5)}, {value.lng.toFixed(5)} ·{' '}
            <a href={mapsLink(value.lat, value.lng)} target="_blank" rel="noreferrer" className="font-bold underline">
              {t('loc.check')}
            </a>
          </p>
          {accuracy > 200 && (
            <p className="text-xs text-yellow-800 mt-2">{t('loc.approx', { m: accuracy })}</p>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              onClick={findLocation}
              disabled={finding}
              className="px-3 py-1.5 rounded-lg bg-white border border-green-200 text-xs font-bold text-green-800 hover:border-green-400 disabled:opacity-60"
            >
              {finding ? t('loc.finding') : t('loc.update')}
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={finding}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500 hover:text-red-500"
            >
              {t('common.remove')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={findLocation}
          disabled={finding}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-purple-200 text-sm font-bold text-purple-700 hover:bg-purple-50 disabled:opacity-60"
        >
          {finding ? t('loc.findingLong') : `📍 ${t('loc.useCurrent')}`}
        </button>
      )}

      {errorKey && (
        <p className="mt-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
          {t(errorKey)}
        </p>
      )}
    </div>
  );
};

export default LocationPicker;
