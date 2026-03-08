"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { useIdentity } from "@/hooks/useIdentity";
import { IdentityGate } from "@/components/IdentityGate";
import type { SpreadsheetDoc } from "@/lib/types";

function formatTime(value: number): string {
  return new Date(value).toLocaleString();
}

export function DashboardClient() {
  const { loading, isReady, identity, setDisplayName, signInGoogle } = useIdentity();
  const [docs, setDocs] = useState<SpreadsheetDoc[]>([]);
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!firebaseReady || !db) {
      return;
    }
    const docsRef = collection(db, "docs");
    const q = query(docsRef, orderBy("updatedAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      const next = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          title: typeof data.title === "string" ? data.title : "Untitled",
          author: typeof data.author === "string" ? data.author : "Unknown",
          updatedAt:
            typeof data.updatedAt?.toMillis === "function"
              ? data.updatedAt.toMillis()
              : Date.now(),
          createdAt:
            typeof data.createdAt?.toMillis === "function"
              ? data.createdAt.toMillis()
              : Date.now()
        };
      });
      setDocs(next);
    });
  }, []);

  const canCreate = useMemo(() => title.trim().length > 0 && !!identity, [title, identity]);

  const createDoc = async (event: FormEvent) => {
    event.preventDefault();
    if (!canCreate || !db) {
      return;
    }
    setCreating(true);
    try {
      await addDoc(collection(db, "docs"), {
        title: title.trim(),
        author: identity?.name ?? "Unknown",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setTitle("");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return <main className="p-8 text-sm text-slate-600">Loading identity...</main>;
  }

  if (!isReady) {
    return (
      <IdentityGate onSave={setDisplayName} onGoogle={signInGoogle} canGoogle={firebaseReady} />
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl p-6">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Document Dashboard</h1>
          <p className="text-sm text-slate-600">
            {identity?.name} is active. Open a doc in multiple tabs to test real-time behavior.
          </p>
        </div>
      </header>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <form className="flex gap-2" onSubmit={createDoc}>
          <input
            className="flex-1 rounded-md border px-3 py-2 text-sm outline-none ring-brand-400 focus:ring"
            placeholder="New document title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <button
            disabled={!canCreate || creating || !firebaseReady}
            type="submit"
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Create
          </button>
        </form>
        {!firebaseReady ? (
          <p className="mt-3 text-sm text-amber-700">
            Firebase is not configured. Add env vars to enable real-time features.
          </p>
        ) : null}
      </section>

      <section className="mt-6 overflow-hidden rounded-xl border bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Last modified</th>
              <th className="px-4 py-3">Author</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-600" colSpan={3}>
                  No documents yet.
                </td>
              </tr>
            ) : (
              docs.map((doc) => (
                <tr key={doc.id} className="border-t">
                  <td className="px-4 py-3">
                    <Link className="font-medium text-brand-700 hover:underline" href={`/docs/${doc.id}`}>
                      {doc.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatTime(doc.updatedAt)}</td>
                  <td className="px-4 py-3 text-slate-700">{doc.author}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
