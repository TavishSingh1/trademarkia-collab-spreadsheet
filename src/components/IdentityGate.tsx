"use client";

import { FormEvent, useState } from "react";

type Props = {
  onSave: (name: string) => Promise<void>;
  onGoogle: () => Promise<void>;
  canGoogle: boolean;
};

export function IdentityGate({ onSave, onGoogle, canGoogle }: Props) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSave(name);
    } catch {
      setError("Failed to save identity.");
    } finally {
      setBusy(false);
    }
  };

  const onGoogleClick = async () => {
    setError(null);
    setBusy(true);
    try {
      await onGoogle();
    } catch {
      setError("Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-24 max-w-md rounded-xl border bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold">Start collaboration</h1>
      <p className="mt-2 text-sm text-slate-600">
        Set a display name or sign in with Google. This identity is visible to collaborators.
      </p>
      <form className="mt-4 space-y-3" onSubmit={onSubmit}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Display name"
          className="w-full rounded-md border px-3 py-2 text-sm outline-none ring-brand-400 focus:ring"
        />
        <button
          disabled={!name.trim() || busy}
          className="w-full rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
          type="submit"
        >
          Continue with name
        </button>
      </form>
      <button
        type="button"
        disabled={!canGoogle || busy}
        onClick={onGoogleClick}
        className="mt-3 w-full rounded-md border bg-slate-50 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        Continue with Google
      </button>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
