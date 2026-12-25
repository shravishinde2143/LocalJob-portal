import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import JobCard from '../components/JobCard';
import { JOB_CATEGORIES, WORK_TYPES } from '../constants';
import { searchJobs } from '../services/api';
import { loadMyLocation, distanceOrigin } from '../location';
import NearMeBox from '../components/NearMeBox';
import { useLang } from '../i18n';

const PAGE_SIZE = 12;

const selectClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white font-medium text-gray-700';

// Search box keeps its own text; re-created (key) when the URL search changes, e.g. on Back
const SearchBox = ({ initial, onSearch }) => {
  const { t } = useLang();
  const [text, setText] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
      className="flex gap-2"
    >
      <div className="relative flex-1">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('jobs.searchPh')}
          className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white"
        />
      </div>
      <button type="submit" className="px-5 sm:px-6 bg-purple-600 text-white rounded-2xl text-sm font-bold hover:bg-purple-700">
        {t('jobs.search')}
      </button>
    </form>
  );
};

const DISTANCE_OPTIONS = [2, 5, 10, 25];

// API filters from the URL filters plus the visitor's location (if shared).
// Distance filter and sort only make sense with a location; nearest first by default.
const buildQuery = (filterKey, coordKey) => {
  const filters = Object.fromEntries(new URLSearchParams(filterKey));
  if (!coordKey) {
    delete filters.max_km;
    delete filters.sort;
    return filters;
  }
  const [lat, lng, approx] = coordKey.split(',');
  return { ...filters, lat, lng, approx: approx === '1', sort: filters.sort || 'distance' };
};

// /jobs?q=&category=&work_type=&gender=&max_km=&sort=
const Jobs = ({ currentUser }) => {
  const { t, tn, tv, errorText } = useLang();
  const [params, setParams] = useSearchParams();
  const filterKey = params.toString();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const workType = params.get('work_type') || '';
  const gender = params.get('gender') || '';
  const maxKm = params.get('max_km') || '';
  const hasFilters = Boolean(q || category || workType || gender || maxKm);

  // Where to measure distances from (GPS, typed area, or a worker's address)
  const [savedLocation, setSavedLocation] = useState(loadMyLocation);
  const origin = distanceOrigin(savedLocation, currentUser);
  const coordKey = origin ? `${origin.lat},${origin.lng},${origin.approx ? 1 : 0}` : '';
  const sort = params.get('sort') || (origin ? 'distance' : 'newest');

  // Results for the current filters; "loading" while they belong to older filters.
  // error keeps the error itself so its message follows the chosen language.
  const requestKey = `${filterKey}#${coordKey}`;
  const [result, setResult] = useState({ key: null, jobs: [], total: 0, error: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const loading = result.key !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const key = `${filterKey}#${coordKey}`;
    searchJobs({ ...buildQuery(filterKey, coordKey), limit: PAGE_SIZE, offset: 0 })
      .then((data) => !cancelled && setResult({ key, jobs: data.jobs, total: data.total, error: null }))
      .catch((err) => !cancelled && setResult({ key, jobs: [], total: 0, error: err }));
    return () => {
      cancelled = true;
    };
  }, [filterKey, coordKey]);

  const handleLocationChange = (location) => {
    setSavedLocation(location);
    if (!location && !distanceOrigin(null, currentUser)) {
      // No location left: distance filter and sort no longer apply
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('max_km');
        next.delete('sort');
        return next;
      });
    }
  };

  const setFilter = (name, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    });
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await searchJobs({
        ...buildQuery(filterKey, coordKey),
        limit: PAGE_SIZE,
        offset: result.jobs.length,
      });
      setResult((prev) => ({ ...prev, jobs: [...prev.jobs, ...data.jobs], total: data.total }));
    } catch (err) {
      setResult((prev) => ({ ...prev, error: err }));
    } finally {
      setLoadingMore(false);
    }
  };

  const nearbyFilterOn = Boolean(maxKm && origin);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-1">{t('jobs.title')}</h1>
        <p className="text-gray-500">{t('jobs.subtitle')}</p>
      </div>

      {/* Search + filters */}
      <section className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-sm mb-6 space-y-3">
        <SearchBox key={q} initial={q} onSearch={(text) => setFilter('q', text)} />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={category} onChange={(e) => setFilter('category', e.target.value)} className={selectClass}>
            <option value="">{t('jobs.allCategories')}</option>
            {JOB_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.icon} {tv('cat', c.name)}
              </option>
            ))}
          </select>

          <select value={workType} onChange={(e) => setFilter('work_type', e.target.value)} className={selectClass}>
            <option value="">{t('jobs.allWorkTypes')}</option>
            {WORK_TYPES.map((type) => (
              <option key={type} value={type}>{tv('wt', type)}</option>
            ))}
          </select>

          <select value={gender} onChange={(e) => setFilter('gender', e.target.value)} className={selectClass}>
            <option value="">{t('jobs.forEveryone')}</option>
            <option value="women">👩 {t('jobs.forWomen')}</option>
            <option value="men">👨 {t('jobs.forMen')}</option>
          </select>
        </div>

        {/* Near me: distance filter + sort */}
        <div className="pt-3 border-t border-gray-100 space-y-3">
          <NearMeBox origin={origin} onChange={handleLocationChange} />
          {origin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select value={maxKm} onChange={(e) => setFilter('max_km', e.target.value)} className={selectClass}>
                  <option value="">{t('jobs.anyDistance')}</option>
                  {DISTANCE_OPTIONS.map((km) => (
                    <option key={km} value={km}>{t('jobs.within', { km })}</option>
                  ))}
                </select>
                <select
                  value={sort}
                  onChange={(e) => setFilter('sort', e.target.value === 'distance' ? '' : e.target.value)}
                  className={selectClass}
                >
                  <option value="distance">{t('jobs.nearest')}</option>
                  <option value="newest">{t('jobs.newest')}</option>
                </select>
              </div>
          )}
        </div>
      </section>

      {/* Results */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <p className="text-sm font-bold text-gray-500">
          {loading ? t('jobs.searching') : tn('jobs.found', result.total)}
        </p>
        {hasFilters && (
          <button onClick={() => setParams({})} className="text-sm font-bold text-purple-600 hover:underline">
            {t('jobs.clear')}
          </button>
        )}
      </div>

      {result.error && (
        <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
          {errorText(result.error)}
        </p>
      )}

      {loading ? (
        <div className="py-16 flex justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
        </div>
      ) : result.jobs.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-3xl border-2 border-dashed border-gray-100">
          <div className="text-4xl mb-3">🔍</div>
          <p className="font-bold text-gray-800 mb-1">
            {nearbyFilterOn
              ? t('jobs.noneWithin', { km: maxKm })
              : hasFilters ? t('jobs.noMatch') : t('common.noJobsYet')}
          </p>
          {hasFilters && (
            <p className="text-sm text-gray-500">
              {nearbyFilterOn ? t('jobs.tryBigger') : t('jobs.tryDifferent')}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {result.jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {result.jobs.length < result.total && (
            <div className="text-center mt-8">
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="px-8 py-3 rounded-2xl border border-gray-200 bg-white font-bold text-gray-700 hover:border-purple-300 hover:text-purple-600 disabled:opacity-60"
              >
                {loadingMore ? t('common.loading') : t('jobs.loadMore')}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
};

export default Jobs;
