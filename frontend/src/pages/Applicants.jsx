import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import ContactLinks from '../components/ContactLinks';
import { getJobApplications, setApplicationStatus } from '../services/api';
import { getCategory } from '../constants';
import { formatRupees } from '../format';
import { useLang } from '../i18n';

// Tab labels: "appl.tab.all", then the shopkeeper's status words
const TABS = ['all', 'pending', 'accepted', 'rejected'];

const initialsOf = (name) =>
  name.split(' ').filter(Boolean).map((p) => p[0].toUpperCase()).slice(0, 2).join('');

const ApplicantCard = ({ application, onSetStatus, busy }) => {
  const { t, tn, tv, ago } = useLang();
  const { worker, status } = application;
  const skills = worker.skills ? worker.skills.split(',').map((s) => s.trim()).filter(Boolean) : [];

  const actionClass = 'px-4 py-2 rounded-xl text-sm font-bold transition disabled:opacity-50';

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 shrink-0 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-extrabold">
          {initialsOf(worker.full_name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-gray-900 break-words">{worker.full_name}</h3>
            <StatusBadge status={status} viewer="shopkeeper" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {t('appl.age', { n: worker.age })} · {tn('f.expYears', worker.experience_years)} · {t('appl.prefers', { type: tv('wt', worker.work_types) })}
          </p>
          <p className="text-xs text-gray-400 mt-0.5 break-words">
            📍 {worker.address} · {t('app.applied', { time: ago(application.created_at) })}
          </p>
        </div>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {skills.map((skill) => (
            <span key={skill} className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">{tv('skill', skill)}</span>
          ))}
        </div>
      )}

      {application.message && (
        <p className="mt-4 p-4 rounded-2xl bg-gray-50 text-sm text-gray-700 whitespace-pre-line break-words">
          “{application.message}”
        </p>
      )}

      {status === 'accepted' && worker.phone && (
        <div className="mt-4 p-4 rounded-2xl bg-green-50 border border-green-200">
          <p className="text-sm text-green-800 mb-1">{t('appl.contact', { name: worker.full_name.split(' ')[0] })}</p>
          <ContactLinks phone={worker.phone} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-4">
        {status !== 'accepted' && (
          <button
            onClick={() => onSetStatus(application, 'accepted')}
            disabled={busy}
            className={`${actionClass} bg-green-600 text-white hover:bg-green-700`}
          >
            ✓ {t('appl.accept')}
          </button>
        )}
        {status !== 'rejected' && (
          <button
            onClick={() => onSetStatus(application, 'rejected')}
            disabled={busy}
            className={`${actionClass} border border-gray-200 text-gray-600 hover:border-red-200 hover:text-red-500`}
          >
            ✕ {t('appl.reject')}
          </button>
        )}
        {status !== 'pending' && (
          <button
            onClick={() => onSetStatus(application, 'pending')}
            disabled={busy}
            className={`${actionClass} text-gray-400 hover:text-purple-600`}
          >
            {t('appl.undo')}
          </button>
        )}
      </div>
    </div>
  );
};

// /jobs/:id/applicants: shopkeeper reviews who applied
const Applicants = () => {
  const { t, tn, tv, errorText } = useLang();
  const { id } = useParams();
  const [data, setData] = useState(null); // { job, applications }
  // The error itself, so its message follows the chosen language
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('all');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    getJobApplications(id)
      .then(setData)
      .catch(setError);
  }, [id]);

  const handleSetStatus = async (application, status) => {
    setBusyId(application.id);
    setError(null);
    try {
      const updated = await setApplicationStatus(application.id, status);
      setData((prev) => ({
        ...prev,
        applications: prev.applications.map((a) => (a.id === updated.id ? updated : a)),
      }));
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  if (!data) {
    return error ? (
      <main className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="text-5xl mb-4">🔒</div>
        <p className="text-gray-600 mb-6">{errorText(error)}</p>
        <Link to="/dashboard" className="inline-block bg-purple-600 text-white font-bold px-6 py-3 rounded-2xl hover:bg-purple-700">
          {t('common.backDashboard')}
        </Link>
      </main>
    ) : (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
      </div>
    );
  }

  const { job, applications } = data;
  const category = getCategory(job.category);
  const countOf = (value) => (value === 'all' ? applications.length : applications.filter((a) => a.status === value).length);
  const shown = tab === 'all' ? applications : applications.filter((a) => a.status === tab);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/dashboard" className="text-sm font-bold text-gray-400 hover:text-purple-600">
        ← {t('common.backDashboard')}
      </Link>

      {/* Job summary */}
      <section className="mt-4 mb-6 bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm flex items-center gap-4">
        <div className="w-14 h-14 shrink-0 rounded-2xl bg-gray-50 flex items-center justify-center text-2xl">{category.icon}</div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{t('appl.for')}</p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 break-words">{job.title}</h1>
          <p className="text-sm text-gray-500">
            {formatRupees(job.pay_amount)}{t(`per.${job.pay_period}`)} · {tv('wt', job.work_type)} · {tn('job.openings', job.openings)}
            {job.status !== 'open' && <span className="ml-2 font-bold text-gray-400">({t('job.closed')})</span>}
          </p>
        </div>
        <Link to={`/jobs/${job.id}`} className="hidden sm:block text-sm font-bold text-purple-600 hover:underline shrink-0">
          {t('appl.viewJob')}
        </Link>
      </section>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl mb-6 overflow-x-auto">
        {TABS.map((value) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`flex-1 whitespace-nowrap px-3 py-2.5 rounded-xl text-sm font-bold transition ${
              tab === value ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {value === 'all' ? t('appl.tab.all') : t(`status.shopkeeper.${value}`)} ({countOf(value)})
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{errorText(error)}</p>
      )}

      {shown.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-3xl border-2 border-dashed border-gray-100">
          <div className="text-4xl mb-3">📭</div>
          <p className="font-bold text-gray-800 mb-1">
            {applications.length === 0 ? t('appl.noneYet') : t('appl.noneHere')}
          </p>
          <p className="text-sm text-gray-500">
            {applications.length === 0 ? t('appl.noneYetText') : t('appl.tryTab')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {shown.map((application) => (
            <ApplicantCard
              key={application.id}
              application={application}
              busy={busyId === application.id}
              onSetStatus={handleSetStatus}
            />
          ))}
        </div>
      )}
    </main>
  );
};

export default Applicants;
