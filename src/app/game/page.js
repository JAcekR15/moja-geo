"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const GameMap = dynamic(() => import("@/components/GameMap"), { ssr: false });

const TOTAL_ROUNDS = 5;
const TIME_LIMIT = 7; // sekundy na rundę (serwer pilnuje tego niezależnie)
const MAX_SCORE = 5000;

export default function GamePage() {
  const router = useRouter();

  const [nickname, setNickname] = useState(null);
  const [gameId, setGameId] = useState(null);
  // "loading" | "guessing" | "result" | "finished" | "error"
  const [phase, setPhase] = useState("loading");
  const [round, setRound] = useState(null); // { number, city }
  const [guess, setGuess] = useState(null);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [result, setResult] = useState(null); // { km, points, ms, target }
  const [total, setTotal] = useState(0);
  const [gameDone, setGameDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const submitting = useRef(false); // blokada podwójnego kliknięcia
  const started = useRef(false); // blokada podwójnego startu (tryb deweloperski Reacta)

  function fail(error) {
    console.error("Błąd:", error.message);
    setErrorMsg(error.message);
    setPhase("error");
    submitting.current = false;
  }

  // Nowa gra: serwer tworzy grę i losuje 5 miast
  async function startGame(nick) {
    setPhase("loading");
    setTotal(0);
    setResult(null);
    setGuess(null);
    setGameDone(false);

    const { data, error } = await supabase.rpc("start_game", { p_nickname: nick });
    if (error) return fail(error);

    setGameId(data);
    await loadRound(data);
  }

  // Pobranie bieżącej rundy: dostajemy tylko nazwę miasta
  async function loadRound(id) {
    setPhase("loading");
    setGuess(null);
    setResult(null);

    const { data, error } = await supabase.rpc("get_round", { p_game_id: id });
    if (error) return fail(error);

    const r = data[0];
    setRound({ number: r.round_no, city: r.city_name });
    setTotal(r.score_so_far);
    setTimeLeft(TIME_LIMIT);
    submitting.current = false;
    setPhase("guessing");
  }

  // Wysłanie strzału: odległość i punkty liczy serwer
  async function submit() {
    if (phase !== "guessing" || submitting.current) return;
    submitting.current = true;

    const { data, error } = await supabase.rpc("submit_guess", {
      p_game_id: gameId,
      p_round_no: round.number,
      p_lat: guess ? guess.lat : null,
      p_lng: guess ? guess.lng : null,
    });
    if (error) return fail(error);

    const r = data[0];
    setResult({
      km: r.result_km,
      points: r.result_score,
      ms: r.result_ms,
      target: { lat: r.target_lat, lng: r.target_lng },
    });
    setTotal(r.game_total);
    setGameDone(r.game_finished);
    setPhase("result");
  }

  // Start przy wejściu na stronę
  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const saved = localStorage.getItem("nickname");
    if (!saved) {
      router.replace("/");
      return;
    }
    setNickname(saved);
    startGame(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Odliczanie 7 sekund; po czasie wysyłamy to, co jest (albo brak strzału)
  useEffect(() => {
    if (phase !== "guessing") return;
    if (timeLeft <= 0) {
      submit();
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft]);

  function next() {
    if (gameDone) setPhase("finished");
    else loadRound(gameId);
  }

  return (
    <main className="fixed inset-0">
      <GameMap
        guess={guess}
        target={phase === "result" || phase === "finished" ? result?.target : null}
        onPick={setGuess}
        disabled={phase !== "guessing"}
      />

      <div className="card absolute left-1/2 top-4 z-[1100] w-[92%] max-w-sm -translate-x-1/2 p-4 text-center shadow-xl">
        {phase === "loading" && <p className="text-[var(--muted)]">Ładowanie...</p>}

        {phase === "error" && (
          <div>
            <p className="mb-3 text-sm text-[var(--danger)]">{errorMsg}</p>
            <Link href="/" className="btn btn-ghost block">
              Wróć do menu
            </Link>
          </div>
        )}

        {(phase === "guessing" || phase === "result") && round && (
          <>
            <div className="flex justify-between text-xs text-[var(--muted)]">
              <span>
                {nickname} · {round.number}/{TOTAL_ROUNDS}
              </span>
              <span>Suma: {total}</span>
            </div>

            <h1 className="my-3 text-3xl font-semibold tracking-tight">{round.city}</h1>

            {phase === "guessing" && (
              <>
                <p
                  className={`mb-3 text-lg tabular-nums ${
                    timeLeft <= 3 ? "text-[var(--danger)]" : "text-[var(--muted)]"
                  }`}
                >
                  {timeLeft} s
                </p>
                <button onClick={submit} disabled={!guess} className="btn btn-primary">
                  {guess ? "Zatwierdź" : "Kliknij na mapie"}
                </button>
              </>
            )}

            {phase === "result" && result && (
              <>
                <p className="text-sm text-[var(--muted)]">
                  {result.km === null
                    ? "Brak odpowiedzi"
                    : `${result.km.toFixed(1)} km od celu`}
                  {" · "}
                  {(result.ms / 1000).toFixed(1)} s
                </p>
                <p className="my-2 text-2xl font-semibold tabular-nums">
                  +{result.points}
                  <span className="text-sm font-normal text-[var(--muted)]"> / {MAX_SCORE}</span>
                </p>
                <button onClick={next} className="btn btn-primary">
                  {gameDone ? "Podsumowanie" : "Następne miasto"}
                </button>
              </>
            )}
          </>
        )}

        {phase === "finished" && (
          <div>
            <p className="text-sm text-[var(--muted)]">Koniec gry · {nickname}</p>
            <p className="my-2 text-5xl font-semibold tabular-nums">{total}</p>
            <p className="text-xs text-[var(--muted)]">z {TOTAL_ROUNDS * MAX_SCORE} punktów</p>
            <p className="my-3 text-sm">Wynik zapisany w rankingu.</p>
            <div className="flex gap-2">
              <button onClick={() => startGame(nickname)} className="btn btn-primary">
                Jeszcze raz
              </button>
              <Link href="/" className="btn btn-ghost">
                Wyniki
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}