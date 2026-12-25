import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BUSINESS_CATEGORIES, WORK_TYPES, WORKER_SKILLS } from '../constants';
import LocationPicker from '../components/LocationPicker';
import ShopPhotosManager from '../components/ShopPhotosManager';
import { updateWorkerProfile, updateShopkeeperProfile } from '../services/api';
import { useLang } from '../i18n';
import { formatPhone } from '../format';

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-purple-500 outline-none text-sm bg-white';

const Section = ({ title, hint, children }) => (
  <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
    <h2 className="text-lg font-bold text-gray-800">{title}</h2>
    {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
);

const Field = ({ label, children }) => (
  <div>
    <label className="block text-sm font-bold text-gray-700 mb-2">{label}</label>
    {children}
  </div>
);

// Shown greyed out: things that can't be changed here
const LockedField = ({ label, value }) => {
  const { t } = useLang();
  return (
    <Field label={label}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-500">
        <span className="break-all">{value}</span>
        <span title={t('profile.locked')} aria-label={t('profile.locked')}>🔒</span>
      </div>
    </Field>
  );
};

const Page = ({ title, subtitle, children }) => {
  const { t } = useLang();
  const navigate = useNavigate();
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <button onClick={() => navigate('/profile')} className="text-sm font-bold text-gray-400 hover:text-purple-600 mb-4">
        ← {t('profile.back')}
      </button>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-purple-600 mb-1">{title}</h1>
      <p className="text-gray-500 text-sm mb-6">{subtitle}</p>
      <div className="space-y-4">{children}</div>
    </main>
  );
};

const SaveButtons = ({ error, saving, onSave }) => {
  const { t } = useLang();
  const navigate = useNavigate();
  return (
    <div className="pt-2">
      {error && (
        <p className="mb-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{error}</p>
      )}
      <button
        onClick={onSave}
        disabled={saving}
        className="w-full bg-yellow-400 text-purple-900 font-bold py-4 rounded-2xl shadow-md hover:bg-yellow-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {saving ? t('common.saving') : t('common.saveChanges')}
      </button>
      <button
        onClick={() => navigate('/profile')}
        className="w-full mt-3 text-gray-500 font-semibold text-xs hover:text-purple-600"
      >
        {t('common.cancel')}
      </button>
    </div>
  );
};

const WorkerProfileForm = ({ worker, onSaved }) => {
  const { t, tv, errorText } = useLang();
  const savedSkills = worker.skills.split(',').map((s) => s.trim()).filter(Boolean);

  const [fullName, setFullName] = useState(worker.full_name);
  const [age, setAge] = useState(String(worker.age));
  const [experience, setExperience] = useState(String(worker.experience_years));
  const [address, setAddress] = useState(worker.address);
  const [skillsList, setSkillsList] = useState([...new Set([...WORKER_SKILLS, ...savedSkills])]);
  const [selectedSkills, setSelectedSkills] = useState(savedSkills);
  const [newSkill, setNewSkill] = useState('');
  const [workType, setWorkType] = useState(worker.work_types);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleSkill = (skill) =>
    setSelectedSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));

  // A newly added skill is selected straight away
  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!skillsList.includes(trimmed)) setSkillsList([...skillsList, trimmed]);
    if (!selectedSkills.includes(trimmed)) setSelectedSkills([...selectedSkills, trimmed]);
    setNewSkill('');
  };

  const validate = () => {
    if (!fullName.trim()) return t('v.fullName');
    if (!age || age < 14 || age > 100) return t('v.age');
    if (experience === '' || experience < 0) return t('v.experience');
    if (!address.trim()) return t('v.address');
    if (selectedSkills.length === 0) return t('v.skills');
    if (!workType) return t('v.workType');
    return '';
  };

  const handleSave = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const user = await updateWorkerProfile({
        full_name: fullName,
        age,
        experience_years: experience,
        address,
        skills: selectedSkills.join(', '),
        work_types: workType,
      });
      onSaved(user);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Page title={t('profile.title')} subtitle={t('profile.subtitle')}>
      <Section title={t('wreg.personal')}>
        <Field label={t('f.fullName')}>
          <input type="text" value={fullName} maxLength={100} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('f.age')}>
            <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} />
          </Field>
          <Field label={t('f.experience')}>
            <input type="number" value={experience} onChange={(e) => setExperience(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </Section>

      <Section title={t('f.address')}>
        <textarea
          value={address}
          maxLength={300}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={t('f.addressPh')}
          className={`${inputClass} h-20`}
        />
      </Section>

      <Section title={t('f.skills')} hint={t('skills.hint')}>
        <div className="flex flex-wrap gap-2">
          {skillsList.map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => toggleSkill(skill)}
              className={`px-3 py-1.5 rounded-full border text-xs font-medium transition ${
                selectedSkills.includes(skill)
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'border-gray-200 text-gray-600 bg-white hover:border-purple-300'
              }`}
            >
              {selectedSkills.includes(skill) ? '✓ ' : ''}{tv('skill', skill)}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addSkill()}
            placeholder={t('skills.addPh')}
            className={`flex-1 ${inputClass}`}
          />
          <button type="button" onClick={addSkill} className="px-4 bg-purple-600 text-white rounded-xl text-sm font-bold hover:bg-purple-700">
            {t('common.add')}
          </button>
        </div>
      </Section>

      <Section title={t('f.workType')}>
        <div className="grid grid-cols-2 gap-2">
          {WORK_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setWorkType(type)}
              className={`py-3 rounded-xl font-semibold text-xs transition ${
                workType === type ? 'bg-yellow-400 text-purple-900' : 'border border-gray-200 text-gray-700 hover:bg-yellow-50'
              }`}
            >
              {tv('wt', type)}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('profile.account')} hint={`${t('profile.lockedPhone')} ${t('profile.lockedAadhaar')}`}>
        <LockedField label={t('f.phone')} value={formatPhone(worker.phone)} />
        <LockedField label={t('f.aadhaar')} value={`XXXX XXXX ${worker.aadhaar_last4}`} />
      </Section>

      <SaveButtons error={error} saving={saving} onSave={handleSave} />
    </Page>
  );
};

const ShopkeeperProfileForm = ({ shopkeeper, onSaved, onUserUpdated }) => {
  const { t, tv, errorText } = useLang();
  const [shopName, setShopName] = useState(shopkeeper.shop_name);
  const [ownerName, setOwnerName] = useState(shopkeeper.owner_name);
  const [category, setCategory] = useState(shopkeeper.category);
  const [address, setAddress] = useState(shopkeeper.address);
  // Only an exact GPS position is shown here; otherwise the server uses the address
  const [coords, setCoords] = useState(
    shopkeeper.location_source === 'gps' ? { lat: shopkeeper.latitude, lng: shopkeeper.longitude } : null
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const validate = () => {
    if (!shopName.trim()) return t('v.shopName');
    if (!ownerName.trim()) return t('v.ownerName');
    if (!category) return t('v.businessCategory');
    if (!address.trim()) return t('v.shopAddress');
    return '';
  };

  const handleSave = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const user = await updateShopkeeperProfile({
        shop_name: shopName,
        owner_name: ownerName,
        category,
        address,
        latitude: coords?.lat,
        longitude: coords?.lng,
      });
      onSaved(user);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  // Older accounts may have a category that's no longer in the list
  const categories = BUSINESS_CATEGORIES.includes(category) || !category
    ? BUSINESS_CATEGORIES
    : [category, ...BUSINESS_CATEGORIES];

  // The bill proved these details; changing them means checking the shop again
  const checkedDetailsChanged = shopkeeper.verification_status === 'verified' && (
    shopName.trim() !== shopkeeper.shop_name
    || ownerName.trim() !== shopkeeper.owner_name
    || address.trim() !== shopkeeper.address
  );

  return (
    <Page title={t('profile.shopTitle')} subtitle={t('profile.shopSubtitle')}>
      {checkedDetailsChanged && (
        <p className="px-4 py-3 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-900 text-sm font-semibold">
          ⚠️ {t('verify.editWarning')}
        </p>
      )}
      <Section title={t('f.businessDetails')}>
        <Field label={t('f.shopName')}>
          <input type="text" value={shopName} maxLength={150} onChange={(e) => setShopName(e.target.value)} className={inputClass} />
        </Field>
        <Field label={t('f.ownerName')}>
          <input type="text" value={ownerName} maxLength={100} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
        </Field>
        <Field label={t('f.businessCategory')}>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
            <option value="">{t('f.selectBusiness')}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{tv('biz', cat)}</option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title={t('f.location')} hint={t('profile.locationHint')}>
        <textarea
          value={address}
          maxLength={300}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={t('f.shopAddressPh')}
          className={`${inputClass} h-24`}
        />
        <Field label={t('profile.mapLabel')}>
          <p className="text-xs text-gray-500 -mt-1 mb-3">{t('profile.mapHint')}</p>
          <LocationPicker value={coords} onChange={setCoords} />
        </Field>
      </Section>

      <Section title={t('photos.title')} hint={t('photos.hintSaved')}>
        <ShopPhotosManager shopkeeper={shopkeeper} onUpdated={onUserUpdated} />
      </Section>

      <Section title={t('profile.account')} hint={t('profile.lockedPhone')}>
        <LockedField label={t('f.phone')} value={formatPhone(shopkeeper.phone)} />
      </Section>

      <SaveButtons error={error} saving={saving} onSave={handleSave} />
    </Page>
  );
};

// /profile/edit
// onUserUpdated(user): shop photos are saved straight away, without "Save Changes"
const EditProfile = ({ currentUser, onSaved, onUserUpdated }) =>
  currentUser.role === 'worker'
    ? <WorkerProfileForm worker={currentUser.data} onSaved={onSaved} />
    : <ShopkeeperProfileForm shopkeeper={currentUser.data} onSaved={onSaved} onUserUpdated={onUserUpdated} />;

export default EditProfile;
