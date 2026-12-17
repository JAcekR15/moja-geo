"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function formatTime(ms) {
  return `${(ms / 1000).toFixed(1)} s`;
}

export default function Leaderboard() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    supabase.rpc("get_leaderboard").then(({ data, error }) => {
      if (error) {
        console.error("Błąd pobierania wyników:", error.message);
        setError(true);
      } else {
        setRows(data);
      }
    });
  }, []);

  if (error) return <p className="text-sm text-[var(--danger)]">Nie udało się pobrać wyników.</p>;
  if (!rows) return <p className="text-sm text-[var(--muted)]">Ładowanie...</p>;
  if (rows.length === 0)
    return <p className="text-sm text-[var(--muted)]">Brak wyników. Zagraj jako pierwszy.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--line)] text-xs text-[var(--muted)]">
            <th className="py-2 pr-3 font-medium">#</th>
            <th className="py-2 pr-3 font-medium">Gracz</th>
            <th className="py-2 pr-3 text-right font-medium">Punkty</th>
            <th className="py-2 pr-3 text-right font-medium">Czas</th>
            <th className="py-2 text-right font-medium">Data</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-[var(--line)] last:border-0">
              <td className="py-2.5 pr-3 text-[var(--muted)]">{i + 1}</td>
              <td className="py-2.5 pr-3 font-medium">{r.nickname}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{r.total_score}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums text-[var(--muted)]">
                {formatTime(r.total_time_ms)}
              </td>
              <td className="py-2.5 text-right tabular-nums text-[var(--muted)]">
                {new Date(r.finished_at).toLocaleDateString("pl-PL")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}