import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { FIELD_LIMITS, UserProfile, UserRole } from '../types/campusfind';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  needsOnboarding: boolean;
  needsEmailVerification: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveProfile: (updates: {
    fullName: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    universityId: string;
    notificationsEnabled: boolean;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
  isStaff: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BOOTSTRAP_ADMIN_EMAIL = 'abelnyongesa23@gmail.com';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  const loadOrCreateProfile = async (user: User) => {
    if (!user.emailVerified) {
      setProfile(null);
      setNeedsEmailVerification(true);
      setNeedsOnboarding(false);
      return;
    }

    setNeedsEmailVerification(false);
    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existing = snap.data() as UserProfile;
        setProfile(existing);
        setNeedsOnboarding(!existing.registrationNumber && existing.role === 'student');
      } else {
        const isBootstrapAdmin =
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
        const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'student';
        const fallbackName = (
          user.displayName ||
          user.email?.split('@')[0] ||
          'Campus Member'
        ).slice(0, FIELD_LIMITS.NAME_MAX);
        const newProfile = {
          uid: user.uid,
          fullName: fallbackName,
          email: (user.email || '').slice(0, 160),
          registrationNumber: '',
          department: '',
          phone: '',
          role: initialRole,
          universityId: 'maseno-uni',
          notificationsEnabled: true,
          isSuspended: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfile);
        setProfile({
          ...newProfile,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        setNeedsOnboarding(initialRole === 'student');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadOrCreateProfile(user);
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setProfile(null);
        setNeedsOnboarding(false);
        setNeedsEmailVerification(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleAuthProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!cred.user.emailVerified) {
      setNeedsEmailVerification(true);
    } else {
      await loadOrCreateProfile(cred.user);
    }
  };

  const registerWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ) => {
    const cred = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    if (fullName.trim()) {
      await updateProfile(cred.user, {
        displayName: fullName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
      });
    }
    await sendEmailVerification(cred.user);
    setNeedsEmailVerification(true);
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshEmailVerification = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await loadOrCreateProfile(updatedUser);
      return true;
    }
    return false;
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setNeedsOnboarding(false);
    setNeedsEmailVerification(false);
  };

  const saveProfile = async (updates: {
    fullName: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    universityId: string;
    notificationsEnabled: boolean;
  }) => {
    if (!firebaseUser || !profile) return;
    const path = `users/${firebaseUser.uid}`;
    const payload = {
      fullName: updates.fullName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
      registrationNumber: (updates.registrationNumber || '').trim().slice(0, 60),
      department: (updates.department || '').trim().slice(0, 100),
      phone: (updates.phone || '').trim().slice(0, 30),
      universityId: updates.universityId,
      notificationsEnabled: updates.notificationsEnabled,
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), payload);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...payload,
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
      setNeedsOnboarding(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await loadOrCreateProfile(firebaseUser);
    }
  };

  const isAdmin =
    Boolean(profile?.role === 'admin' && !profile.isSuspended) ||
    Boolean(
      firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
        firebaseUser?.emailVerified
    );

  const isStaff =
    isAdmin || Boolean(profile?.role === 'staff' && !profile.isSuspended);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        needsOnboarding,
        needsEmailVerification,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        refreshEmailVerification,
        sendPasswordReset,
        signOut,
        saveProfile,
        refreshProfile,
        isAdmin,
        isStaff,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
