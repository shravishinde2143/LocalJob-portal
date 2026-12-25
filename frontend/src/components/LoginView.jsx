import React, { useState } from 'react';
import { sendOtp, login } from '../services/api';
import { isValidPhone } from '../validation';
import { useLang } from '../i18n';
import OtpStep from './OtpStep';
import PhoneField from './PhoneField';

const LoginView = ({ type, onBack, onLoggedIn, onRegisterInstead }) => {
  const { t, errorText } = useLang();
  const isWorker = type === 'worker';

  // 10 digits, without +91
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Set once the code is texted: { testMode }
  const [otpStep, setOtpStep] = useState(null);

  // Step 1: text a login code to the phone
  const handleSendCode = async () => {
    if (!isValidPhone(phone)) {
      setError(t('v.phone'));
      return;
    }

    setError('');
    setLoading(true);
    try {
      const data = await sendOtp(phone, type, 'login');
      setOtpStep({ testMode: data.test_mode });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: check the code and open the dashboard
  const handleVerify = async (code) => {
    const data = await login(phone, type, code);
    onLoggedIn(data.user, data.token);
  };

  if (otpStep) {
    return (
      <OtpStep
        phone={phone}
        testMode={otpStep.testMode}
        submitLabel={t('login.otpSubmit')}
        onSubmit={handleVerify}
        onResend={() => sendOtp(phone, type, 'login')}
        onBack={() => setOtpStep(null)}
        backLabel={`← ${t('login.otpBack')}`}
      />
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md bg-white rounded-[32px] overflow-hidden shadow-2xl shadow-purple-100 border border-gray-100">
        <div className="p-8 sm:p-10">

          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">
              {isWorker ? t('login.workerTitle') : t('login.shopTitle')}
            </h1>
            <p className="text-gray-500 font-medium leading-relaxed">
              {t('login.subtitle')}
            </p>
          </div>

          {/* Mobile number */}
          <div className="mb-8">
            <label className="block text-sm font-bold text-gray-700 mb-3">
              {t('f.phone')}
            </label>
            <PhoneField value={phone} onChange={setPhone} onEnter={handleSendCode} className="py-1" />
          </div>

          {error && (
            <p className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
              {error}
            </p>
          )}

          {/* Send code */}
          <button
            onClick={handleSendCode}
            disabled={loading}
            className="w-full bg-orange-600 text-white font-bold py-4 rounded-2xl shadow-xl shadow-orange-100 hover:bg-orange-700 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? t('common.sendingCode') : t('login.sendCode')}
          </button>

          <div className="mt-6 pt-6 border-t border-gray-100 text-center space-y-4">
            <p className="text-sm font-bold text-gray-400">
              {t('auth.newHere')}{' '}
              <button onClick={onRegisterInstead} className="text-purple-600 hover:underline">
                {t('auth.createAccount')}
              </button>
            </p>
            <button
              onClick={onBack}
              className="text-gray-400 font-bold text-xs hover:text-purple-600 transition-colors"
            >
              {t('common.cancelBack')}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};

export default LoginView;
