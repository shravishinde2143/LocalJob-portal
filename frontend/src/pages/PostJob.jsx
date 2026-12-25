import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import JobCard from '../components/JobCard';
import LocationPicker from '../components/LocationPicker';
import { JOB_CATEGORIES, WORK_TYPES, PAY_PERIODS, GENDER_OPTIONS, JOB_SKILLS } from '../constants';
import { createJob, updateJob, getJob } from '../services/api';
import { useLang } from '../i18n';

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white';

const Section = ({ number, title, hint, children }) => (
  <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
    <h2 className="text-lg font-bold text-gray-800">
      {number}. {title}
    </h2>
    {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const Label = ({ children }) => (
  <label className="block text-sm font-bold text-gray-700 mb-2">{children}</label>
);

// Used for both /jobs/new and /jobs/:id/edit.
// onDone({ key, params }) goes back to the dashboard with a message.
const PostJob = ({ shopkeeper, onDone }) => {
  const { t, tv, errorText } = useLang();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [workType, setWorkType] = useState('');
  const [openings, setOpenings] = useState(1);
  const [timing, setTiming] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payPeriod, setPayPeriod] = useState('month');
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [location, setLocation] = useState(shopkeeper.address);
  const [genderPreference, setGenderPreference] = useState('any');
  // GPS position of the workplace; new jobs start with the shop's GPS position.
  // Without GPS the server places the job from its address (approximate).
  const [coords, setCoords] = useState(
    shopkeeper.location_source === 'gps' ? { lat: shopkeeper.latitude, lng: shopkeeper.longitude } : null
  );

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingJob, setLoadingJob] = useState(isEdit);

  // Edit mode: load the job into the form
  useEffect(() => {
    if (!isEdit) return;
    getJob(id)
      .then((job) => {
        if (job.shopkeeper_id !== shopkeeper.id) {
          setError(t('err.notYourJob'));
          return;
        }
        setTitle(job.title);
        setCategory(job.category);
        setDescription(job.description);
        setWorkType(job.work_type);
        setOpenings(job.openings);
        setTiming(job.timing || '');
        setPayAmount(String(job.pay_amount));
        setPayPeriod(job.pay_period);
        setSkills(job.skills ? job.skills.split(',').map((s) => s.trim()).filter(Boolean) : []);
        setLocation(job.location);
        setGenderPreference(job.gender_preference || 'any');
        setCoords(job.location_source === 'gps' ? { lat: job.latitude, lng: job.longitude } : null);
      })
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoadingJob(false));
  // Load once per job; t/errorText only translate messages
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit, shopkeeper.id]);

  const toggleSkill = (skill) =>
    setSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (trimmed && !skills.includes(trimmed)) setSkills([...skills, trimmed]);
    setNewSkill('');
  };

  const validate = () => {
    if (title.trim().length < 3) return t('v.jobTitle');
    if (!category) return t('v.jobCategory');
    if (description.trim().length < 10) return t('v.describe');
    if (!workType) return t('v.workType');
    if (!openings || openings < 1 || openings > 100) return t('v.openings');
    if (!payAmount || Number(payAmount) < 1) return t('v.pay');
    if (!location.trim()) return t('v.location');
    return '';
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setSaving(true);
    const fields = {
      title,
      category,
      description,
      work_type: workType,
      openings,
      timing,
      pay_amount: payAmount,
      pay_period: payPeriod,
      skills: skills.join(', '),
      location,
      gender_preference: genderPreference,
      latitude: coords?.lat,
      longitude: coords?.lng,
    };
    try {
      const job = isEdit ? await updateJob(id, fields) : await createJob(fields);
      onDone({ key: isEdit ? 'post.savedNotice' : 'post.liveNotice', params: { title: job.title } });
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  // What workers will see, updated as the shopkeeper types
  const previewJob = {
    title: title.trim(),
    shop_name: shopkeeper.shop_name,
    category: category || 'Other',
    work_type: workType,
    location: location.trim(),
    gender_preference: genderPreference,
    pay_amount: payAmount,
    pay_period: payPeriod,
  };

  const preview = (
    <div>
      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
        {t('post.preview')}
      </p>
      <JobCard job={previewJob} />
    </div>
  );

  if (loadingJob) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
      </div>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <button
        onClick={() => navigate('/dashboard')}
        className="text-sm font-bold text-gray-400 hover:text-purple-600 mb-4"
      >
        ← {t('common.backDashboard')}
      </button>

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-purple-600 mb-1">
          {isEdit ? t('post.titleEdit') : t('post.titleNew')}
        </h1>
        <p className="text-gray-500 text-sm">
          {isEdit ? t('post.subEdit') : t('post.subNew', { shop: shopkeeper.shop_name })}
        </p>
        {shopkeeper.verification_status !== 'verified' && (
          <p className="mt-3 px-4 py-3 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-900 text-sm font-semibold">
            🙈 {t('verify.postNote')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Form */}
        <div className="lg:col-span-3 space-y-4">

          <Section number={1} title={t('post.s1')}>
            <div className="space-y-4">
              <div>
                <Label>{t('post.jobTitle')}</Label>
                <input
                  type="text"
                  value={title}
                  maxLength={100}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('post.jobTitlePh')}
                  className={inputClass}
                />
              </div>

              <div>
                <Label>{t('f.category')}</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {JOB_CATEGORIES.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setCategory(c.name)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition ${
                        category === c.name
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'border-gray-200 text-gray-700 hover:border-purple-300'
                      }`}
                    >
                      <span className="text-base">{c.icon}</span>
                      <span className="min-w-0">{tv('cat', c.name)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label>{t('post.describe')}</Label>
                <textarea
                  value={description}
                  maxLength={1000}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('post.describePh')}
                  className={`${inputClass} h-28`}
                />
                <p className="text-right text-xs text-gray-400 mt-1">{description.length}/1000</p>
              </div>
            </div>
          </Section>

          <Section number={2} title={t('post.s2')}>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {WORK_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWorkType(type)}
                    className={`py-3 rounded-xl font-semibold text-xs transition ${
                      workType === type
                        ? 'bg-yellow-400 text-purple-900'
                        : 'border border-gray-200 text-gray-700 hover:bg-yellow-50'
                    }`}
                  >
                    {tv('wt', type)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>{t('post.people')}</Label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenings((n) => Math.max(1, Number(n) - 1))}
                      className="w-11 h-11 shrink-0 rounded-xl border border-gray-200 font-bold text-lg text-gray-600 hover:border-purple-400"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={openings}
                      onChange={(e) => setOpenings(e.target.value === '' ? '' : Number(e.target.value))}
                      className={`${inputClass} text-center`}
                    />
                    <button
                      type="button"
                      onClick={() => setOpenings((n) => Math.min(100, Number(n) + 1))}
                      className="w-11 h-11 shrink-0 rounded-xl border border-gray-200 font-bold text-lg text-gray-600 hover:border-purple-400"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <Label>{t('post.hours')}</Label>
                  <input
                    type="text"
                    value={timing}
                    maxLength={100}
                    onChange={(e) => setTiming(e.target.value)}
                    placeholder={t('post.hoursPh')}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </Section>

          <Section number={3} title={t('post.s3')} hint={t('post.s3hint')}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {GENDER_OPTIONS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGenderPreference(g.value)}
                  className={`flex sm:flex-col items-center gap-3 sm:gap-1 px-4 py-3 rounded-xl border text-left sm:text-center transition ${
                    genderPreference === g.value
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'border-gray-200 text-gray-700 hover:border-purple-300'
                  }`}
                >
                  <span className="text-2xl">{g.icon}</span>
                  <span>
                    <span className="block text-sm font-bold">{t(`gender.${g.value}`)}</span>
                    <span className={`block text-xs ${genderPreference === g.value ? 'text-purple-100' : 'text-gray-400'}`}>
                      {t(`genderDetail.${g.value}`)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Section>

          <Section number={4} title={t('post.s4')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{t('post.amount')}</Label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                  <input
                    type="number"
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="12000"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
              <div>
                <Label>{t('post.paid')}</Label>
                <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-xl">
                  {PAY_PERIODS.map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setPayPeriod(period)}
                      className={`py-2.5 rounded-lg text-xs font-bold transition ${
                        payPeriod === period ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-500'
                      }`}
                    >
                      {t(`period.${period}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          <Section number={5} title={t('post.s5')} hint={t('post.s5hint')}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[...new Set([...JOB_SKILLS, ...skills])].map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium transition ${
                    skills.includes(skill)
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'border-gray-200 text-gray-600 bg-white hover:border-purple-300'
                  }`}
                >
                  {skills.includes(skill) ? '✓ ' : ''}{tv('skill', skill)}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addSkill()}
                placeholder={t('skills.addPhShort')}
                className={`flex-1 ${inputClass}`}
              />
              <button
                type="button"
                onClick={addSkill}
                className="px-4 bg-purple-600 text-white rounded-xl text-sm font-bold hover:bg-purple-700"
              >
                {t('common.add')}
              </button>
            </div>
          </Section>

          <Section number={6} title={t('f.location')} hint={t('post.s6hint')}>
            <textarea
              value={location}
              maxLength={300}
              onChange={(e) => setLocation(e.target.value)}
              className={`${inputClass} h-20`}
            />
            <p className="text-sm font-bold text-gray-700 mt-4 mb-1">{t('post.onMap')}</p>
            <p className="text-xs text-gray-500 mb-3">
              {coords ? t('post.mapSet') : t('post.mapUnset')}
            </p>
            <LocationPicker value={coords} onChange={setCoords} />
          </Section>

          {/* Preview on phones (on bigger screens it's on the right) */}
          <div className="lg:hidden">{preview}</div>

          <div className="pt-2">
            {error && (
              <p className="mb-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
                {error}
              </p>
            )}
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="w-full bg-yellow-400 text-purple-900 font-bold py-4 rounded-2xl shadow-md hover:bg-yellow-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? t('common.saving') : isEdit ? t('common.saveChanges') : t('post.submit')}
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full mt-3 text-gray-500 font-semibold text-xs hover:text-purple-600"
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>

        {/* Preview on bigger screens */}
        <aside className="hidden lg:block lg:col-span-2 lg:sticky lg:top-24">
          {preview}
          <p className="text-xs text-gray-400 mt-4 leading-relaxed">
            {t('post.tip')}
          </p>
        </aside>
      </div>
    </main>
  );
};

export default PostJob;
