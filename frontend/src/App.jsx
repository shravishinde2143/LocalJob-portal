import React, { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import WorkerRegistration from './components/WorkerRegistration';
import ShopkeeperRegistration from './components/ShopkeeperRegistration';
import LoginView from './components/LoginView';
import AuthChoice from './components/AuthChoice';
import WorkerDashboard from './components/WorkerDashboard';
import ShopkeeperDashboard from './components/ShopkeeperDashboard';
import Home from './pages/Home';
import PostJob from './pages/PostJob';
import Jobs from './pages/Jobs';
import JobDetails from './pages/JobDetails';
import Applicants from './pages/Applicants';
import EditProfile from './pages/EditProfile';
import Profile from './pages/Profile';
import VerifyShop from './pages/VerifyShop';
import { getToken, saveToken, clearToken, getMe, logout } from './services/api';

// Page URLs:
//   /                                    home
//   /login, /register                    choose Worker or Shopkeeper
//   /login/worker, /login/shopkeeper     login with a code sent by SMS
//   /register/worker, /register/shopkeeper
//   /dashboard                           only when logged in
//   /profile, /profile/edit              your own profile (also in the navbar's profile icon)
//   /jobs                                all open jobs, with search and filters
//   /jobs/:id                            one job with its full description
//   /jobs/new, /jobs/:id/edit            shopkeepers only
//   /jobs/:id/applicants                 shopkeeper reviews who applied
//   /verify                              shopkeeper uploads the electricity bill (shop check)
//
// All text on screen comes from src/i18n (English, Hindi, Marathi).

const Loading = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-10 h-10 rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin" />
  </div>
);

const Dashboard = ({ currentUser, onUserUpdated }) => {
  const location = useLocation();
  // Set by navigate('/dashboard', { state: { justRegistered, notice } });
  // notice is { key, params } so it shows in the chosen language
  const justRegistered = location.state?.justRegistered ?? false;
  const notice = location.state?.notice ?? null;

  if (!currentUser) return <Navigate to="/login" replace />;

  return currentUser.role === 'worker'
    ? <WorkerDashboard worker={currentUser.data} justRegistered={justRegistered} notice={notice} />
    : (
      <ShopkeeperDashboard
        shopkeeper={currentUser.data}
        justRegistered={justRegistered}
        notice={notice}
        onUpdated={onUserUpdated}
      />
    );
};

const App = () => {
  const navigate = useNavigate();
  // { role: 'worker' | 'shopkeeper', data: {...} } when logged in
  const [currentUser, setCurrentUser] = useState(null);
  // True while we ask the backend who the saved token belongs to
  const [checkingLogin, setCheckingLogin] = useState(() => Boolean(getToken()));

  // After a page refresh, log the user back in from the saved token
  useEffect(() => {
    if (!getToken()) return;
    getMe()
      .then(({ role, user }) => setCurrentUser({ role, data: user }))
      .catch((err) => {
        // Expired or unknown token; keep it if the server was just unreachable
        if (err.response?.status === 401) clearToken();
      })
      .finally(() => setCheckingLogin(false));
  }, []);

  const handleSignedIn = (role, data, token, justRegistered) => {
    saveToken(token);
    setCurrentUser({ role, data });
    navigate('/dashboard', { state: { justRegistered } });
    window.scrollTo(0, 0);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Log out locally even if the server can't be reached
    }
    clearToken();
    setCurrentUser(null);
    navigate('/');
  };

  // Login / register pages are for logged-out users only
  const guestOnly = (page) => (currentUser ? <Navigate to="/dashboard" replace /> : page);

  // Posting jobs is for logged-in shopkeepers only
  const shopkeeperOnly = (page) => {
    if (!currentUser) return <Navigate to="/login/shopkeeper" replace />;
    if (currentUser.role !== 'shopkeeper') return <Navigate to="/dashboard" replace />;
    return page;
  };

  // notice: { key, params } shown as a green banner on the dashboard
  const goToDashboard = (notice) => {
    navigate('/dashboard', { state: { notice } });
    window.scrollTo(0, 0);
  };

  // The logged-in user's details changed on the server (e.g. shop check finished, photos changed)
  const handleUserUpdated = useCallback(
    (user) => setCurrentUser((prev) => (prev ? { ...prev, data: user } : prev)),
    []
  );

  const handleBillSubmitted = (user) => {
    handleUserUpdated(user);
    goToDashboard({ key: 'verify.sent' });
  };

  const handleProfileSaved = (user) => {
    setCurrentUser((prev) => ({ ...prev, data: user }));
    navigate('/profile', { state: { notice: { key: 'profile.savedNotice' } } });
    window.scrollTo(0, 0);
  };

  // The server has already deleted the account and its logins
  const handleAccountDeleted = () => {
    clearToken();
    setCurrentUser(null);
    navigate('/', { state: { notice: { key: 'delete.done' } } });
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen pb-12 bg-[#fdfdfd]">
      <Navbar currentUser={currentUser} onLogout={handleLogout} onAccountDeleted={handleAccountDeleted} />

      {checkingLogin ? (
        <Loading />
      ) : (
        <Routes>
          <Route path="/" element={<Home currentUser={currentUser} />} />

          <Route path="/login" element={guestOnly(<AuthChoice intent="login" />)} />
          <Route path="/register" element={guestOnly(<AuthChoice intent="register" />)} />

          <Route
            path="/register/worker"
            element={guestOnly(
              <WorkerRegistration
                onBack={() => navigate('/')}
                onRegistered={(worker, token) => handleSignedIn('worker', worker, token, true)}
              />
            )}
          />
          <Route
            path="/register/shopkeeper"
            element={guestOnly(
              <ShopkeeperRegistration
                onBack={() => navigate('/')}
                onRegistered={(shopkeeper, token) => handleSignedIn('shopkeeper', shopkeeper, token, true)}
              />
            )}
          />

          <Route
            path="/login/worker"
            element={guestOnly(
              <LoginView
                type="worker"
                onBack={() => navigate('/')}
                onLoggedIn={(worker, token) => handleSignedIn('worker', worker, token, false)}
                onRegisterInstead={() => navigate('/register/worker')}
              />
            )}
          />
          <Route
            path="/login/shopkeeper"
            element={guestOnly(
              <LoginView
                type="shopkeeper"
                onBack={() => navigate('/')}
                onLoggedIn={(shopkeeper, token) => handleSignedIn('shopkeeper', shopkeeper, token, false)}
                onRegisterInstead={() => navigate('/register/shopkeeper')}
              />
            )}
          />

          <Route path="/dashboard" element={<Dashboard currentUser={currentUser} onUserUpdated={handleUserUpdated} />} />
          <Route
            path="/verify"
            element={shopkeeperOnly(
              <VerifyShop shopkeeper={currentUser?.data} onUpdated={handleUserUpdated} onSubmitted={handleBillSubmitted} />
            )}
          />

          <Route
            path="/profile"
            element={currentUser
              ? <Profile currentUser={currentUser} onLogout={handleLogout} onAccountDeleted={handleAccountDeleted} />
              : <Navigate to="/login" replace />}
          />
          <Route
            path="/profile/edit"
            element={currentUser
              ? <EditProfile currentUser={currentUser} onSaved={handleProfileSaved} onUserUpdated={handleUserUpdated} />
              : <Navigate to="/login" replace />}
          />

          <Route path="/jobs" element={<Jobs currentUser={currentUser} />} />
          <Route path="/jobs/:id" element={<JobDetails currentUser={currentUser} />} />
          <Route
            path="/jobs/new"
            element={shopkeeperOnly(<PostJob shopkeeper={currentUser?.data} onDone={goToDashboard} />)}
          />
          <Route path="/jobs/:id/applicants" element={shopkeeperOnly(<Applicants />)} />
          <Route
            path="/jobs/:id/edit"
            element={shopkeeperOnly(<PostJob shopkeeper={currentUser?.data} onDone={goToDashboard} />)}
          />

          {/* Unknown address: go home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </div>
  );
};

export default App;
