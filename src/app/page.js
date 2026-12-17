"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Leaderboard from "@/components/Leaderboard";

export default function HomePage() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setNickname(localStorage.getItem("nickname") || "");
  }, []);

  function startGame(e) {
    e.preventDefault();
    const nick = nickname.trim();
    if (nick.length < 2 || nick.length > 20) {
      setError("Nick musi mieć od 2 do 20 znaków.");
      return;
    }
    localStorage.setItem("nickname", nick);
    router.push("/game");
  }

  return (
    <main className="min-h-screen px-4 py-16">
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight">Zgadnij Miasto</h1>
        <p className="mt-2 text-[var(--muted)]">
          5 miast, 7 sekund na każde. Maksymalnie 5000 punktów za miasto.
        </p>

        <form onSubmit={startGame} className="card mt-8 p-5">
          <label htmlFor="nick" className="mb-2 block text-sm text-[var(--muted)]">
            Nick
          </label>
          <input
            id="nick"
            type="text"
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setError("");
            }}
            maxLength={20}
            placeholder="np. Kasia123"
            className="input"
          />
          {error && <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
          <button type="submit" className="btn btn-primary mt-4">
            Zagraj
          </button>
        </form>

        <h2 className="mb-3 mt-12 text-lg font-semibold">Najlepsze wyniki</h2>
        <div className="card p-4">
          <Leaderboard />
        </div>
      </div>
    </main>
  );
}