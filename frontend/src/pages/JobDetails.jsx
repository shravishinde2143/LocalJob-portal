import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getJob, getMyApplications, applyForJob, withdrawApplication, photoUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ContactLinks from '../components/ContactLinks';
import { getCategory, getGender } from '../constants';
import { formatRupees } from '../format';
import { loadMyLocation, distanceOrigin, formatDistance, mapsLink, directionsLink } from '../location';
import { useLang } from '../i18n';

const Fact = ({ icon, label, value }) => (
  <div className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50">
    <span className="text-xl">{icon}</span>
    <div className="min-w-0">
      <p className="text-xs text-gray-400 font-medium">{label}</p>
      <p className="text-sm font-bold text-gray-800 break-words">{value}</p>
    </div>
  </div>
);

// Worker's apply area: Apply button, then the application's status
const ApplyBox = ({ job }) => {
  const { t, ago, errorText } = useLang();
  // undefined = still checking, null = not applied yet
  const [application, setApplication] = useState(undefined);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyApplications(job.id)
      .then((list) => setApplication(list[0] || null))
      .catch(() => setApplication(null));
  }, [job.id]);

  const handleApply = async () => {
    setBusy(true);
    setError('');
    try {
      setApplication(await applyForJob(job.id, message));
      setShowForm(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!window.confirm(t('apply.confirmWithdraw'))) return;
    setBusy(true);
    setError('');
    try {
      await withdrawApplication(application.id);
      setApplication(null);
      setMessage('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const errorBox = error && (
    <p className="mt-3 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{error}</p>
  );

  if (application === undefined) {
    return (
      <div className="py-4 flex justify-center">
        <div className="w-6 h-6 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
      </div>
    );
  }

  // Already applied: show the status
  if (application) {
    return (
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <StatusBadge status={application.status} viewer="worker" />
          <span className="text-xs text-gray-400">{t('app.applied', { time: ago(application.created_at) })}</span>
        </div>

        {application.status === 'pending' && (
          <>
            <p className="text-sm text-gray-600 mb-4">{t('apply.sent')}</p>
            <button
              onClick={handleWithdraw}
              disabled={busy}
              className="w-full py-3 rounded-2xl border border-gray-200 text-sm font-bold text-gray-600 hover:border-red-200 hover:text-red-500 disabled:opacity-60"
            >
              {t('apply.withdraw')}
            </button>
          </>
        )}

        {application.status === 'accepted' && (
          <div className="p-4 rounded-2xl bg-green-50 border border-green-200">
            <p className="text-sm font-bold text-green-800 mb-1">{t('apply.congrats')} 🎉</p>
            <p className="text-sm text-green-800 mb-2">{t('apply.acceptedText')}</p>
            <ContactLinks phone={application.shop_phone} />
          </div>
        )}

        {application.status === 'rejected' && (
          <p className="text-sm text-gray-600">
            {t('apply.rejectedText')}{' '}
            <Link to="/jobs" className="font-bold text-purple-600 hover:underline">{t('apply.findMore')}</Link>
          </p>
        )}
        {errorBox}
      </div>
    );
  }

  if (job.status !== 'open') {
    return <p className="text-sm text-gray-500">{t('details.noLonger')}</p>;
  }

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="w-full bg-yellow-400 text-purple-900 font-bold py-3.5 rounded-2xl shadow-md hover:bg-yellow-300 transition-all active:scale-[0.98]"
      >
        {t('apply.now')}
      </button>
    );
  }

  // Apply form
  return (
    <div>
      <label className="block text-sm font-bold text-gray-700 mb-2">{t('apply.messageLabel')}</label>
      <textarea
        value={message}
        maxLength={500}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={t('apply.messagePh')}
        className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm h-24"
      />
      <p className="text-right text-xs text-gray-400 mb-3">{message.length}/500</p>
      <p className="text-xs text-gray-500 mb-4 leading-relaxed">{t('apply.privacy')}</p>
      <button
        onClick={handleApply}
        disabled={busy}
        className="w-full bg-yellow-400 text-purple-900 font-bold py-3.5 rounded-2xl shadow-md hover:bg-yellow-300 disabled:opacity-60"
      >
        {busy ? t('common.sending') : t('apply.send')}
      </button>
      <button
        onClick={() => setShowForm(false)}
        disabled={busy}
        className="w-full mt-2 text-xs font-bold text-gray-400 hover:text-purple-600"
      >
        {t('common.cancel')}
      </button>
      {errorBox}
    </div>
  );
};

// /jobs/:id: everything about one job
const JobDetails = ({ currentUser }) => {
  const { t, tn, tv, ago } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [job, setJob] = useState(null);
  const [notFound, setNotFound] = useState(false);

  // With a known location (GPS, typed area or worker's address) the job comes with its distance
  const origin = distanceOrigin(loadMyLocation(), currentUser);
  const originKey = origin ? `${origin.lat},${origin.lng},${origin.approx ? 1 : 0}` : '';

  useEffect(() => {
    const [lat, lng, approx] = originKey ? originKey.split(',') : [];
    getJob(id, originKey ? { lat, lng, approx: approx === '1' } : null)
      .then(setJob)
      .catch(() => setNotFound(true));
  }, [id, originKey]);

  // Go back if the user came from inside the site, otherwise to the jobs list
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/jobs'));

  if (notFound) {
    return (
      <main className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h1 className="text-2xl font-extrabold text-gray-900 mb-2">{t('details.notFound')}</h1>
        <p className="text-gray-500 mb-6">{t('details.notFoundText')}</p>
        <Link to="/jobs" className="inline-block bg-purple-600 text-white font-bold px-6 py-3 rounded-2xl hover:bg-purple-700">
          {t('details.browse')}
        </Link>
      </main>
    );
  }

  if (!job) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
      </div>
    );
  }

  const category = getCategory(job.category);
  const gender = getGender(job.gender_preference);
  const isOpen = job.status === 'open';
  const isOwner = currentUser?.role === 'shopkeeper' && currentUser.data.id === job.shopkeeper_id;
  const skills = job.skills ? job.skills.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const hasMap = job.latitude != null && job.longitude != null;

  // The right-hand box: what this visitor can do with the job
  const renderAction = () => {
    if (isOwner) {
      return (
        <>
          <p className="text-sm text-gray-500 mb-4">{t('details.yourPost')}</p>
          <Link
            to={`/jobs/${job.id}/applicants`}
            className="block text-center w-full bg-purple-600 text-white font-bold py-3.5 rounded-2xl hover:bg-purple-700"
          >
            {t('details.viewApplicants')}
          </Link>
          <Link
            to={`/jobs/${job.id}/edit`}
            className="block text-center w-full mt-2 py-3 rounded-2xl border border-gray-200 text-sm font-bold text-gray-600 hover:border-purple-300 hover:text-purple-600"
          >
            {t('details.editJob')}
          </Link>
        </>
      );
    }
    // Workers see their application status even after a job closes
    if (currentUser?.role === 'worker') {
      return <ApplyBox job={job} />;
    }
    if (!isOpen) {
      return <p className="text-sm text-gray-500">{t('details.noLonger')}</p>;
    }
    if (currentUser?.role === 'shopkeeper') {
      return <p className="text-sm text-gray-500">{t('details.onlyWorkers')}</p>;
    }
    return (
      <>
        <p className="text-sm text-gray-500 mb-4">{t('details.guestText')}</p>
        <Link
          to="/register/worker"
          className="block text-center w-full bg-yellow-400 text-purple-900 font-bold py-3.5 rounded-2xl hover:bg-yellow-300"
        >
          {t('details.registerWorker')}
        </Link>
        <p className="text-sm text-gray-500 mt-3 text-center">
          {t('details.already')}{' '}
          <Link to="/login/worker" className="font-bold text-purple-600 hover:underline">{t('nav.login')}</Link>
        </p>
      </>
    );
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <button onClick={goBack} className="text-sm font-bold text-gray-400 hover:text-purple-600 mb-4">
        ← {t('common.back')}
      </button>

      {!isOpen && (
        <div className="mb-6 px-5 py-4 rounded-2xl bg-gray-100 border border-gray-200 text-gray-600 text-sm font-semibold">
          {t('details.closedBanner')}
        </div>
      )}
      {isOwner && !job.shop_verified && (
        <div className="mb-6 px-5 py-4 rounded-2xl bg-yellow-50 border border-yellow-200 text-yellow-900 text-sm font-semibold">
          🙈 {t('details.hiddenOwner')}{' '}
          <Link to="/verify" className="text-purple-700 underline">{t('verify.button')}</Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Job details */}
        <article className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-16 h-16 shrink-0 rounded-2xl bg-gray-50 flex items-center justify-center text-3xl">
              {category.icon}
            </div>
            <div className="min-w-0">
              <span className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider uppercase mb-2 ${category.color}`}>
                {tv('cat', category.name)}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 break-words">{job.title}</h1>
              <p className="text-gray-500 mt-1">
                {job.shop_name} · <span className="text-gray-400 text-sm">{t('job.posted', { time: ago(job.created_at) })}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
            <Fact icon="💰" label={t('details.pay')} value={`${formatRupees(job.pay_amount)} ${t(`per.${job.pay_period}`)}`} />
            <Fact icon="🕒" label={t('f.workType')} value={tv('wt', job.work_type)} />
            <Fact icon="👥" label={t('details.people')} value={tn('job.openings', job.openings)} />
            <Fact
              icon={gender.icon}
              label={t('details.who')}
              value={gender.value === 'any' ? t('gender.anyLong') : t(`gender.${gender.value}`)}
            />
            {job.timing && <Fact icon="⏰" label={t('details.hours')} value={job.timing} />}
            <Fact icon="📍" label={t('f.location')} value={job.location} />
            {job.distance_km != null && (
              <Fact
                icon="🧭"
                label={t('details.distance')}
                value={t(job.distance_approx ? 'details.fromYouApprox' : 'details.fromYou', { d: formatDistance(job.distance_km) })}
              />
            )}
          </div>

          <h2 className="text-lg font-bold text-gray-900 mb-3">{t('details.about')}</h2>
          <p className="text-gray-700 leading-relaxed whitespace-pre-line break-words mb-8">{job.description}</p>

          {skills.length > 0 && (
            <>
              <h2 className="text-lg font-bold text-gray-900 mb-3">{t('details.skills')}</h2>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span key={skill} className="px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
                    {tv('skill', skill)}
                  </span>
                ))}
              </div>
            </>
          )}
        </article>

        {/* Apply + shop */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <p className="text-3xl font-extrabold text-purple-700">
              {formatRupees(job.pay_amount)}
              <span className="text-base text-gray-400 font-medium ml-1">{t(`per.${job.pay_period}`)}</span>
            </p>
            <div className="mt-5">{renderAction()}</div>
          </section>

          <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('details.aboutShop')}</h2>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-orange-100 flex items-center justify-center text-2xl">🏪</div>
              <div className="min-w-0">
                <p className="font-bold text-gray-900 break-words">{job.shop_name}</p>
                <p className="text-xs text-gray-400">{tv('biz', job.shop_category)}</p>
                {job.shop_verified && (
                  <span
                    title={t('details.verifiedHint')}
                    className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700"
                  >
                    ✓ {t('verify.verifiedBadge')}
                  </span>
                )}
              </div>
            </div>
            {job.shop_photos?.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {job.shop_photos.map((photo) => (
                  // Tap a photo to see it full size
                  <a key={photo.id} href={photoUrl(photo.url)} target="_blank" rel="noreferrer">
                    <img
                      src={photoUrl(photo.url)}
                      alt={t('details.shopPhoto', { shop: job.shop_name })}
                      loading="lazy"
                      className="aspect-square w-full rounded-xl object-cover border border-gray-100 hover:opacity-90"
                    />
                  </a>
                ))}
              </div>
            )}
            <p className="text-sm text-gray-600 break-words">📍 {job.shop_address}</p>
            {hasMap && (
              <div className="flex flex-wrap gap-2 mt-4">
                <a
                  href={mapsLink(job.latitude, job.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:border-purple-300 hover:text-purple-600"
                >
                  🗺️ {t('loc.openMaps')}
                </a>
                <a
                  href={directionsLink(job.latitude, job.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:border-purple-300 hover:text-purple-600"
                >
                  🧭 {t('loc.directions')}
                </a>
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
};

export default JobDetails;
