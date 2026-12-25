import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { InfoRow, SuccessBanner } from '../components/DashboardParts';
import DeleteAccountDialog from '../components/DeleteAccountDialog';
import { formatPhone, initialsOf } from '../format';
import { mapsLink } from '../location';
import { photoUrl } from '../services/api';
import { useLang } from '../i18n';

// /profile: the logged-in person's details, with edit / logout / delete
const Profile = ({ currentUser, onLogout, onAccountDeleted }) => {
  const { t, tn, tv } = useLang();
  // e.g. "Your profile has been updated" after saving
  const notice = useLocation().state?.notice;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isWorker = currentUser.role === 'worker';
  const user = currentUser.data;
  const name = isWorker ? user.full_name : user.shop_name;
  const skills = isWorker ? user.skills.split(',').map((s) => s.trim()).filter(Boolean) : [];

  // Shop's place on the map: exact (GPS), rough (from address) or missing
  const mapStatus = user.location_source === 'gps'
    ? t('profile.mapGps')
    : user.location_source === 'address' ? t('profile.mapAddress') : t('profile.mapNone');

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/dashboard" className="text-sm font-bold text-gray-400 hover:text-purple-600">
        ← {t('common.backDashboard')}
      </Link>

      {notice && (
        <div className="mt-4">
          <SuccessBanner key={notice.key} message={t(notice.key, notice.params)} />
        </div>
      )}

      {/* Header */}
      <section className="mt-4 mb-6 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex items-center gap-4">
        <div className={`w-16 h-16 shrink-0 rounded-3xl flex items-center justify-center text-2xl font-extrabold text-white ${
          isWorker ? 'bg-purple-600' : 'bg-orange-500'
        }`}>
          {initialsOf(name)}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-gray-900 break-words">{name}</h1>
          <p className="text-sm text-gray-500 whitespace-nowrap">{formatPhone(user.phone)}</p>
          <span className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
            isWorker ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
          }`}>
            {t(`role.${currentUser.role}`)}
          </span>
        </div>
      </section>

      {/* Details */}
      <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-2">
          {isWorker ? t('wreg.personal') : t('f.businessDetails')}
        </h2>
        {isWorker ? (
          <>
            <InfoRow label={t('f.name')} value={user.full_name} />
            <InfoRow label={t('f.age')} value={user.age} />
            <InfoRow label={t('f.experience')} value={tn('f.expYears', user.experience_years)} />
            <InfoRow label={t('f.address')} value={user.address} />
            <InfoRow label={t('f.workType')} value={tv('wt', user.work_types)} />
            <InfoRow
              label={t('f.aadhaar')}
              value={user.aadhaar_last4 ? `XXXX XXXX ${user.aadhaar_last4}` : t('f.notAdded')}
            />
            <p className="text-sm text-gray-400 font-medium mt-4 mb-2">{t('f.skills')}</p>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span key={skill} className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
                  {tv('skill', skill)}
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <InfoRow label={t('f.shop')} value={user.shop_name} />
            <InfoRow label={t('f.owner')} value={user.owner_name} />
            <InfoRow label={t('f.category')} value={tv('biz', user.category)} />
            <InfoRow label={t('f.address')} value={user.address} />
            <InfoRow
              label={t('profile.mapLabel')}
              value={
                user.latitude != null ? (
                  <a href={mapsLink(user.latitude, user.longitude)} target="_blank" rel="noreferrer" className="text-purple-600 hover:underline">
                    {mapStatus}
                  </a>
                ) : mapStatus
              }
            />
            <InfoRow
              label={t('verify.status')}
              value={
                user.verification_status === 'unsubmitted' || user.verification_status === 'rejected' ? (
                  <Link to="/verify" className="text-purple-600 hover:underline">
                    {t(`verify.status.${user.verification_status}`)} · {t('verify.button')}
                  </Link>
                ) : t(`verify.status.${user.verification_status}`)
              }
            />
            {user.photos?.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-4">
                {user.photos.map((photo) => (
                  <img
                    key={photo.id}
                    src={photoUrl(photo.url)}
                    alt=""
                    className="aspect-square w-full rounded-xl object-cover border border-gray-100"
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Actions */}
      <div className="space-y-3">
        <Link
          to="/profile/edit"
          className="block text-center w-full py-3.5 rounded-2xl bg-purple-600 text-white font-bold hover:bg-purple-700"
        >
          ✏️ {t('menu.edit')}
        </Link>
        <button
          onClick={onLogout}
          className="w-full py-3.5 rounded-2xl border border-gray-200 bg-white font-bold text-gray-700 hover:border-purple-300 hover:text-purple-600"
        >
          🚪 {t('nav.logout')}
        </button>
        <button
          onClick={() => setConfirmDelete(true)}
          className="w-full py-3 rounded-2xl text-sm font-bold text-red-600 hover:bg-red-50"
        >
          🗑️ {t('menu.delete')}
        </button>
      </div>

      {confirmDelete && (
        <DeleteAccountDialog
          role={currentUser.role}
          onCancel={() => setConfirmDelete(false)}
          onDeleted={onAccountDeleted}
        />
      )}
    </main>
  );
};

export default Profile;
