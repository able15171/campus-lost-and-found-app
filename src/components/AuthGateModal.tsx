import React, { useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  MailCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { University } from '../types/campusfind';
import { useAuth } from '../context/AuthContext';

interface AuthGateModalProps {
  open: boolean;
  onClose: () => void;
  universities: University[];
}

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in your Firebase Console (Authentication > Sign-in method > Email/Password). Enable it there, or sign in instantly with Google below.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. If this is your first time using Email & Password, switch to the Register tab first.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No account found with that email. Switch to Register to create your account.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Use the Sign In tab or Google Sign-In.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  return raw;
}

export function AuthGateModal({
  open,
  onClose,
  universities,
}: AuthGateModalProps) {
  const {
    firebaseUser,
    profile,
    needsEmailVerification,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshEmailVerification,
    sendPasswordReset,
    saveProfile,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'register' | 'onboarding'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [regNumber, setRegNumber] = useState(profile?.registrationNumber || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [universityId, setUniversityId] = useState(
    profile?.universityId || 'maseno-uni'
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      if (mode === 'register') {
        await registerWithEmail(regFullName, email, password);
        setInfoMsg(
          'Account created! Check your inbox for the verification email before proceeding.'
        );
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setErrorMsg('Enter your email address above to receive a password reset link.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      await sendPasswordReset(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const verified = await refreshEmailVerification();
      if (!verified) {
        setErrorMsg('Email is not verified yet. Please click the link in your inbox and try again.');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email resent. Please check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(fullName.trim() || profile?.fullName)) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      await saveProfile({
        fullName: (fullName || profile?.fullName || '').trim(),
        registrationNumber: regNumber.trim(),
        department: department.trim(),
        phone: phone.trim(),
        universityId,
        notificationsEnabled: true,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 sm:p-8 relative shadow-xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>

        {!firebaseUser ? (
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[#174EA6] text-white flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'onboarding'
                    ? 'How CampusFind Works'
                    : mode === 'register'
                    ? 'Create CampusFind Account'
                    : 'Sign In to CampusFind'}
                </h2>
                <p className="text-xs text-slate-500">
                  Maseno University Lost &amp; Found Portal
                </p>
              </div>
            </div>

            {mode === 'onboarding' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#EFF6FF] space-y-2.5 text-sm text-slate-700">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#174EA6] mt-0.5 shrink-0" />
                    <p>
                      <strong>Report Lost or Found:</strong> Log missing belongings or items found across Siriba and College campuses with photos.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#174EA6] mt-0.5 shrink-0" />
                    <p>
                      <strong>Automated AI Matching:</strong> Every new report automatically checks active listings and alerts you if a likely match appears.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#174EA6] mt-0.5 shrink-0" />
                    <p>
                      <strong>Verified Handover:</strong> Private identifying marks stay hidden until campus staff or administrators verify your ownership claim.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="w-full min-h-[46px] rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Sign In / Register Switch */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFF6FF] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-white text-[#174EA6] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white text-[#174EA6] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Register
                  </button>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#174EA6] leading-relaxed">
                    {infoMsg}
                  </div>
                )}

                <form onSubmit={handleEmailAuth} className="space-y-3">
                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="e.g., Abel Nyongesa"
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@university.ac.ke"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handlePasswordReset}
                          className="text-xs font-semibold text-[#174EA6] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Please wait...'
                        : mode === 'register'
                        ? 'Create Account'
                        : 'Sign In with Email'}
                    </span>
                  </button>
                </form>

                <div className="relative py-1 flex items-center">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="px-3 text-xs text-slate-400">or</span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#174EA6]" />
                  <span>Continue with Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('onboarding')}
                  className="w-full min-h-[40px] text-xs font-semibold text-slate-500 hover:text-[#174EA6] transition-colors cursor-pointer"
                >
                  How CampusFind Works
                </button>
              </div>
            )}
          </div>
        ) : needsEmailVerification ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#174EA6] flex items-center justify-center shrink-0">
                <MailCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Verify Your Email Address
                </h2>
                <p className="text-xs text-slate-500">
                  Signed in as {firebaseUser.email}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the link in your inbox, then select &quot;I&apos;ve Verified My Email&quot; below to activate your CampusFind workspace.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#174EA6]">
                {infoMsg}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={handleCheckVerified}
                className="w-full min-h-[46px] rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Checking...' : "I've Verified My Email"}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleResendVerification}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full min-h-[40px] text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Sign Out / Switch Account
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCompleteProfile} className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Complete Your Campus Profile
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Confirm your Maseno University details for verified item handovers.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName || profile?.fullName || ''}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Grace Achieng Otieno"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#174EA6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  University / Campus
                </label>
                <select
                  value={universityId}
                  onChange={(e) => setUniversityId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reg. / Staff Number
                </label>
                <input
                  type="text"
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="e.g., CCS/00142/023"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#174EA6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School / Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g., Computing & Informatics"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#174EA6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone (Private)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., +254 712 345 678"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#174EA6] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 min-h-[46px] rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors disabled:opacity-60"
              >
                {loading ? 'Saving...' : 'Save & Continue'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Skip
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
