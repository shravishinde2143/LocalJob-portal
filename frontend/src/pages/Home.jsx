import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import JobCard from '../components/JobCard';
import { SuccessBanner } from '../components/DashboardParts';
import { getOpenJobs } from '../services/api';
import { useLang } from '../i18n';

const Home = ({ currentUser }) => {
  const { t } = useLang();
  const navigate = useNavigate();
  // e.g. "Your account has been deleted"
  const notice = useLocation().state?.notice;
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);

  useEffect(() => {
    getOpenJobs(6)
      .then(setJobs)
      .catch(() => setJobs([]))
      .finally(() => setLoadingJobs(false));
  }, []);

  // Logged-in users go to their dashboard instead of signing up again
  const goTo = (path) => navigate(currentUser ? '/dashboard' : path);

  return (
    <main className="max-w-6xl mx-auto px-6 pt-12">
      {notice && <SuccessBanner key={notice.key} message={t(notice.key, notice.params)} />}

      {/* Hero Section */}
      <section className="mb-12 text-center md:text-left">
        <div className="inline-block bg-yellow-400 text-purple-900 text-[11px] font-extrabold px-3 py-1.5 rounded-full mb-6 tracking-wider shadow-sm">
          {t('home.badge')}
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold text-gray-900 mb-4 leading-tight">
          {t('home.title')}{' '}
          <span className="text-purple-600">
            {t('home.titleAccent')}
          </span>
        </h1>

        <p className="text-gray-500 text-lg md:text-xl font-medium max-w-xl mx-auto md:mx-0">
          {t('home.subtitle')}
        </p>
      </section>

      {/* Main Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">

        {/* Find Jobs -> browse all jobs (no login needed) */}
        <div
          onClick={() => navigate('/jobs')}
          className="bg-purple-600 rounded-[32px] p-8 text-white cursor-pointer shadow-lg hover:scale-[1.01] transition"
        >
          <h2 className="text-2xl font-bold mb-1">
            {t('home.findJobs')}
          </h2>
          <p className="text-purple-100 text-xs font-bold tracking-wider">
            {t('home.findJobsText')}
          </p>
        </div>

        {/* Post Job -> shopkeeper signs up */}
        <div
          onClick={() => goTo('/register/shopkeeper')}
          className="bg-white rounded-[32px] p-8 border shadow-sm cursor-pointer hover:scale-[1.01] transition"
        >
          <h2 className="text-2xl font-bold text-gray-900 mb-1">
            {t('home.postJob')}
          </h2>
          <p className="text-gray-400 text-xs font-bold tracking-wider">
            {t('home.postJobText')}
          </p>
        </div>
      </div>

      {/* Recent Jobs */}
      <div className="flex items-center justify-between gap-3 mb-8">
        <h2 className="text-2xl font-bold text-gray-900">
          {t('home.recentJobs')}
        </h2>
        <Link to="/jobs" className="text-sm font-bold text-purple-600 hover:underline shrink-0">
          {t('common.viewAllJobs')} →
        </Link>
      </div>

      {loadingJobs ? (
        <div className="py-12 mb-16 flex justify-center">
          <div className="w-8 h-8 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="mb-16 py-12 px-6 text-center rounded-3xl border-2 border-dashed border-gray-100">
          <div className="text-4xl mb-3">📋</div>
          <p className="text-gray-500 font-medium">{t('common.noJobsYet')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}

      {/* CTA Section */}
      <section className="bg-purple-700 rounded-[32px] p-10 text-center text-white shadow-xl">
        <h2 className="text-3xl font-extrabold mb-4">
          {t('home.ready')}
        </h2>

        <p className="mb-8 text-lg">
          {t('home.readyText')}
        </p>

        <button
          onClick={() => goTo('/register/worker')}
          className="bg-yellow-400 text-purple-900 px-8 py-4 rounded-3xl font-bold hover:scale-105 transition"
        >
          {t('home.readyButton')}
        </button>
      </section>

    </main>
  );
};

export default Home;
