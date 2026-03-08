"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import type { Presence, SpreadsheetCell } from "@/lib/types";
import { columnLetter, makeCellKey, TOTAL_COLUMNS, TOTAL_ROWS } from "@/lib/grid";
import { evaluateFormula } from "@/lib/formula";
import { useIdentity } from "@/hooks/useIdentity";
import { IdentityGate } from "@/components/IdentityGate";
import clsx from "clsx";

type Props = {
  docId: string;
};

const HEARTBEAT_MS = 8_000;
const SAVE_DEBOUNCE_MS = 250;

type CellMap = Record<string, SpreadsheetCell>;

export function SpreadsheetEditor({ docId }: Props) {
  const { loading, isReady, identity, setDisplayName, signInGoogle } = useIdentity();
  const [cells, setCells] = useState<CellMap>({});
  const [activeUsers, setActiveUsers] = useState<Presence[]>([]);
  const [title, setTitle] = useState("Untitled");
  const [writeCount, setWriteCount] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const evalCell = useCallback(
    (cellRef: string, visited: Set<string>): number => {
      if (visited.has(cellRef)) {
        return 0;
      }
      visited.add(cellRef);
      const raw = cells[cellRef]?.raw ?? "";
      if (!raw) {
        return 0;
      }
      const rendered = evaluateFormula(raw, (ref, pass) => evalCell(ref, new Set(pass)), visited);
      const numeric = Number(rendered);
      return Number.isFinite(numeric) ? numeric : 0;
    },
    [cells]
  );

  const renderedCells = useMemo(() => {
    const next: Record<string, string> = {};
    for (let r = 0; r < TOTAL_ROWS; r += 1) {
      for (let c = 0; c < TOTAL_COLUMNS; c += 1) {
        const key = makeCellKey(r, c);
        const raw = cells[key]?.raw ?? "";
        if (!raw) {
          next[key] = "";
          continue;
        }
        next[key] = evaluateFormula(raw, (ref, visited) => evalCell(ref, new Set(visited)), new Set([key]));
      }
    }
    return next;
  }, [cells, evalCell]);

  useEffect(() => {
    if (!db || !firebaseReady) {
      return;
    }
    const docRef = doc(db, "docs", docId);
    const unsubDoc = onSnapshot(docRef, (snapshot) => {
      const data = snapshot.data();
      if (!data) {
        return;
      }
      if (typeof data.title === "string") {
        setTitle(data.title);
      }
    });

    const cellsRef = collection(db, "docs", docId, "cells");
    const unsubCells = onSnapshot(query(cellsRef), (snapshot) => {
      const next: CellMap = {};
      snapshot.forEach((entry) => {
        const data = entry.data();
        next[entry.id] = {
          raw: typeof data.raw === "string" ? data.raw : "",
          updatedAt:
            typeof data.updatedAt?.toMillis === "function" ? data.updatedAt.toMillis() : Date.now(),
          updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : "unknown"
        };
      });
      setCells(next);
    });

    const presenceRef = collection(db, "docs", docId, "presence");
    const unsubPresence = onSnapshot(query(presenceRef), (snapshot) => {
      const now = Date.now();
      const users = snapshot.docs
        .map((entry) => {
          const data = entry.data();
          return {
            uid: entry.id,
            name: typeof data.name === "string" ? data.name : "Unknown",
            color: typeof data.color === "string" ? data.color : "#94a3b8",
            activeAt:
              typeof data.activeAt?.toMillis === "function" ? data.activeAt.toMillis() : now
          } as Presence;
        })
        .filter((user) => now - user.activeAt < HEARTBEAT_MS * 2)
        .sort((a, b) => b.activeAt - a.activeAt);
      setActiveUsers(users);
    });

    return () => {
      unsubDoc();
      unsubCells();
      unsubPresence();
    };
  }, [docId]);

  useEffect(() => {
    if (!db || !identity) {
      return;
    }
    const presenceDoc = doc(db, "docs", docId, "presence", identity.uid);
    const beat = () =>
      setDoc(
        presenceDoc,
        {
          uid: identity.uid,
          name: identity.name,
          color: identity.color,
          activeAt: serverTimestamp()
        },
        { merge: true }
      );
    void beat();
    const interval = setInterval(() => {
      void beat();
    }, HEARTBEAT_MS);

    const cleanup = () => {
      void deleteDoc(presenceDoc);
    };
    window.addEventListener("beforeunload", cleanup);
    return () => {
      clearInterval(interval);
      window.removeEventListener("beforeunload", cleanup);
      cleanup();
    };
  }, [docId, identity]);

  const saveCell = async (cellKey: string, raw: string) => {
    if (!db || !identity) {
      return;
    }
    setWriteCount((v) => v + 1);
    try {
      await setDoc(
        doc(db, "docs", docId, "cells", cellKey),
        {
          raw,
          updatedAt: serverTimestamp(),
          updatedBy: identity.uid
        },
        { merge: true }
      );
      await updateDoc(doc(db, "docs", docId), { updatedAt: serverTimestamp() });
    } finally {
      setWriteCount((v) => Math.max(0, v - 1));
    }
  };

  const queueCellSave = (cellKey: string, raw: string) => {
    if (saveTimers.current[cellKey]) {
      clearTimeout(saveTimers.current[cellKey]);
    }
    saveTimers.current[cellKey] = setTimeout(() => {
      void saveCell(cellKey, raw);
    }, SAVE_DEBOUNCE_MS);
  };

  const moveSelection = (current: string, deltaRow: number, deltaCol: number) => {
    const match = current.match(/^([A-Z])([1-9][0-9]*)$/);
    if (!match) {
      return;
    }
    const [, col, row] = match;
    const c = col.charCodeAt(0) - "A".charCodeAt(0);
    const r = Number(row) - 1;
    const nextC = Math.max(0, Math.min(TOTAL_COLUMNS - 1, c + deltaCol));
    const nextR = Math.max(0, Math.min(TOTAL_ROWS - 1, r + deltaRow));
    setSelected(makeCellKey(nextR, nextC));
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
    <main className="mx-auto flex min-h-screen max-w-[1200px] flex-col p-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link className="text-sm text-brand-700 hover:underline" href="/">
            Back to dashboard
          </Link>
          <h1 className="text-xl font-semibold">{title}</h1>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span
            className={clsx(
              "rounded-full px-3 py-1",
              writeCount > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
            )}
          >
            {writeCount > 0 ? "Saving..." : "Synced"}
          </span>
          <span className="text-slate-600">You: {identity?.name}</span>
        </div>
      </header>

      <section className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Active users</span>
        {activeUsers.length === 0 ? (
          <span className="text-sm text-slate-600">No one else online</span>
        ) : (
          activeUsers.map((user) => (
            <span
              key={user.uid}
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: user.color }} />
              {user.name}
            </span>
          ))
        )}
      </section>

      <div className="flex-1 overflow-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full border-separate border-spacing-0">
          <thead className="sticky top-0 z-20 bg-slate-100">
            <tr>
              <th className="sticky left-0 z-30 w-14 border-b border-r bg-slate-100 px-2 py-2 text-xs text-slate-700">
                #
              </th>
              {Array.from({ length: TOTAL_COLUMNS }).map((_, colIndex) => (
                <th
                  key={columnLetter(colIndex)}
                  className="min-w-32 border-b border-r px-2 py-2 text-center text-xs font-semibold text-slate-700"
                >
                  {columnLetter(colIndex)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: TOTAL_ROWS }).map((_, rowIndex) => (
              <tr key={rowIndex}>
                <th className="sticky left-0 z-10 border-b border-r bg-slate-100 px-2 py-2 text-xs text-slate-700">
                  {rowIndex + 1}
                </th>
                {Array.from({ length: TOTAL_COLUMNS }).map((__, colIndex) => {
                  const key = makeCellKey(rowIndex, colIndex);
                  const raw = cells[key]?.raw ?? "";
                  const selectedCell = selected === key;
                  const showingFormulaResult = raw.startsWith("=") && !selectedCell;
                  const inputValue = selectedCell ? (drafts[key] ?? raw) : showingFormulaResult ? renderedCells[key] : raw;
                  return (
                    <td key={key} className="border-b border-r align-top">
                      <input
                        className={clsx(
                          "h-9 w-full border-0 bg-white px-2 text-sm outline-none",
                          selectedCell && "ring-2 ring-brand-500"
                        )}
                        value={inputValue}
                        onFocus={() => {
                          setSelected(key);
                          setDrafts((prev) => ({ ...prev, [key]: raw }));
                        }}
                        onBlur={() =>
                          setDrafts((prev) => {
                            const next = { ...prev };
                            delete next[key];
                            return next;
                          })
                        }
                        onChange={(event) => {
                          const value = event.target.value;
                          setDrafts((prev) => ({ ...prev, [key]: value }));
                          setCells((prev) => ({
                            ...prev,
                            [key]: {
                              raw: value,
                              updatedAt: Date.now(),
                              updatedBy: identity?.uid ?? "local"
                            }
                          }));
                          queueCellSave(key, value);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "ArrowDown") {
                            event.preventDefault();
                            moveSelection(key, 1, 0);
                          } else if (event.key === "ArrowUp") {
                            event.preventDefault();
                            moveSelection(key, -1, 0);
                          } else if (event.key === "ArrowLeft") {
                            moveSelection(key, 0, -1);
                          } else if (event.key === "ArrowRight") {
                            moveSelection(key, 0, 1);
                          } else if (event.key === "Enter") {
                            event.preventDefault();
                            moveSelection(key, 1, 0);
                          } else if (event.key === "Tab") {
                            event.preventDefault();
                            moveSelection(key, 0, event.shiftKey ? -1 : 1);
                          }
                        }}
                        title={raw.startsWith("=") ? `Formula: ${raw}` : ""}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Formulas: =SUM(A1,B1,C1) and arithmetic like =A1+B2*3. Cell values are stored as raw inputs.
      </p>
    </main>
  );
}
