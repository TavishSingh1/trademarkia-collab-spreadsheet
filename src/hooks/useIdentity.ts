"use client";

import { useEffect, useMemo, useState } from "react";
import { pickColor } from "@/lib/colors";
import { auth, firebaseReady, googleProvider } from "@/lib/firebase";
import { signInAnonymously, signInWithPopup } from "firebase/auth";
import type { UserIdentity } from "@/lib/types";

const IDENTITY_STORAGE_KEY = "tm_sheet_identity";

function randomId(): string {
  return crypto.randomUUID().slice(0, 8);
}

export function useIdentity() {
  const [identity, setIdentity] = useState<UserIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem(IDENTITY_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as UserIdentity;
        setIdentity(parsed);
      } catch {
        localStorage.removeItem(IDENTITY_STORAGE_KEY);
      }
    }
    setLoading(false);
  }, []);

  const isReady = useMemo(() => !loading && identity !== null, [loading, identity]);

  const saveIdentity = (name: string, uid?: string) => {
    const actualUid = uid ?? randomId();
    const next: UserIdentity = { uid: actualUid, name, color: pickColor(actualUid) };
    localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(next));
    setIdentity(next);
  };

  const setDisplayName = async (name: string) => {
    if (!name.trim()) {
      return;
    }
    if (firebaseReady && auth) {
      const cred = await signInAnonymously(auth);
      saveIdentity(name.trim(), cred.user.uid);
      return;
    }
    saveIdentity(name.trim());
  };

  const signInGoogle = async () => {
    if (!firebaseReady || !auth) {
      return;
    }
    const cred = await signInWithPopup(auth, googleProvider);
    const name = cred.user.displayName ?? "Google User";
    saveIdentity(name, cred.user.uid);
  };

  return {
    loading,
    isReady,
    identity,
    setDisplayName,
    signInGoogle
  };
}
