# Zgadnij Miasto

Gra webowa w Next.js i Supabase. Gra losuje polskie miasto (co najmniej 40 000 mieszkańców), a gracz klika na mapie Polski w miejscu, w którym według niego to miasto leży. Po zatwierdzeniu gra pokazuje prawdziwe położenie miasta, odległość w kilometrach i zdobyte punkty. Im bliżej, tym więcej punktów (maksymalnie 5000 za rundę). Pełna gra ma 5 rund, a wyniki trafiają do rankingu.

**Autor:** _imię i nazwisko_
**Wdrożona gra:** _link do Vercel_

## Technologie

- Next.js (App Router), JavaScript
- Supabase (PostgreSQL, funkcje SQL wywoływane przez `rpc()`)
- Leaflet i react-leaflet (mapa)
- Tailwind CSS (wygląd)
- Dane miast: GeoNames (`cities15000.zip`)
- Git i GitHub

### Uwaga o kafelkach mapy

Treść zadania wskazuje kafelki CARTO `light_nolabels`. Obecnie ten adres zwraca kafelek z napisem „API KEY REQUIRED”, więc wymaga klucza API. Zamiast niego użyto kafelków **Esri World Light Gray Base**, które nie wymagają klucza i nie pokazują nazw miast:

```
https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}
```

Kolejność w adresie to `z/y/x` (inna niż w CARTO).

## Uruchomienie lokalne

1. Pobierz repozytorium i zainstaluj zależności:

   ```bash
   npm install
   ```

2. Skopiuj `.env.example` do `.env.local` i uzupełnij wartości (Supabase → Project Settings → API Keys):

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://twoj-projekt.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
   ```

   Używany jest wyłącznie klucz **publishable** (publiczny). Klucz tajny (`secret` / `service_role`) nie jest potrzebny i nie może trafić do przeglądarki ani do repozytorium.

3. W Supabase (SQL Editor) wykonaj plik `supabase/schema.sql`. Tworzy on tabele `games` i `rounds`, funkcje SQL oraz uprawnienia.

4. Zaimportuj miasta do tabeli `cities` (opis poniżej w sekcji „Dane”).

5. Uruchom aplikację:

   ```bash
   npm run dev
   ```

   Gra będzie dostępna pod adresem http://localhost:3000.

## Dane

Źródło: `cities15000.zip` z GeoNames (https://download.geonames.org/export/dump/) oraz `admin1CodesASCII.txt` (nazwy województw). Do tabeli `cities` trafiły tylko wiersze, które spełniają wszystkie trzy warunki:

- `country_code = 'PL'`
- `population >= 40000`
- `feature_code <> 'PPLX'` (bez dzielnic Warszawy jako osobnych miast)

Dane zostały przefiltrowane skryptem, zapisane do pliku CSV i zaimportowane przez Table Editor w Supabase. Po imporcie lista została przejrzyta i poprawiona.

## Baza danych

| Tabela | Opis |
|---|---|
| `cities` | Miasta: `id`, `name`, `voivodeship`, `population`, `lat`, `lng` |
| `games` | Pojedyncza gra: `id` (uuid), `nickname` (2–20 znaków), `total_score`, `total_time_ms`, `finished`, `created_at`, `finished_at` |
| `rounds` | Runda gry, 5 wierszy na grę: `id`, `game_id`, `round_number` (1–5), `city_id`, `started_at`, `answered_at`, `guess_lat`, `guess_lng`, `distance_km`, `score`, `time_ms` |

Ograniczenia w tabeli `rounds`: para `(game_id, round_number)` jest unikalna, a para `(game_id, city_id)` też, więc miasto nie może powtórzyć się w jednej grze.

## Logika po stronie serwera

Przeglądarka **nie ma dostępu do tabel**. Na tabelach `cities`, `games` i `rounds` włączono Row Level Security i odebrano uprawnienia rolom `anon` i `authenticated`. Jedyną drogą do danych są cztery funkcje SQL z `security definer`:

| Funkcja | Zadanie |
|---|---|
| `start_game(nick)` | Sprawdza nick (2–20 znaków), tworzy grę i losuje 5 różnych miast |
| `get_round(game_id)` | Zwraca numer bieżącej rundy i **tylko nazwę miasta** (bez współrzędnych) oraz zaczyna liczyć czas rundy |
| `submit_guess(game_id, round_no, lat, lng)` | Waliduje strzał, liczy odległość i punkty, zapisuje rundę i dopiero wtedy zwraca prawdziwe położenie miasta |
| `get_leaderboard()` | Zwraca 20 najlepszych zakończonych gier |

Co pilnuje serwer:

- **Brak podglądu odpowiedzi.** Współrzędne miasta pojawiają się w odpowiedzi dopiero po zapisaniu strzału. W DevTools (Network) odpowiedź `get_round` zawiera tylko numer rundy, nazwę miasta i sumę punktów.
- **Jeden strzał na rundę i brak pomijania rund.** Serwer zawsze bierze pierwszą nieodpowiedzianą rundę, wymaga zgodności numeru rundy z parametrem i blokuje wiersz gry na czas zapisu (`for update`).
- **Poprawne dane.** Współrzędne spoza Polski (`48.9–55.0` szerokości, `13.9–24.3` długości) są odrzucane, a nick pusty lub dłuższy niż 20 znaków również.
- **Limit czasu.** Runda trwa 7 sekund. Serwer mierzy czas od pobrania miasta, a odpowiedź po 9 sekundach (7 s plus 2 s zapasu na opóźnienie sieci) daje 0 punktów.

## Wzory

Odległość liczona wzorem haversine (promień Ziemi 6371 km), punkty:

```
punkty = round(5000 * exp(-odległość_km / 150))
```

Przykłady: 0 km daje 5000 punktów, 50 km około 3580, 100 km około 2570, 300 km około 680.

## Mapa

- Leaflet ładowany tylko po stronie przeglądarki: `dynamic(() => import("@/components/GameMap"), { ssr: false })`.
- Widok i przesuwanie ograniczone przez `maxBounds`: `[[48.9, 13.9], [55.0, 24.3]]`.
- Kliknięcie stawia jeden znacznik, a kolejne kliknięcie go przesuwa.
- Klikanie jest możliwe tylko w granicach Polski (niewidoczna warstwa GeoJSON z `public/poland.geo.json`).
- Znaczniki to `CircleMarker`, bo domyślne ikony Leaflet w Next.js nie mają poprawnych ścieżek do obrazków.

## Struktura projektu

```
src/
  app/
    page.js          strona startowa: nick i ranking
    game/page.js     gra
  components/
    GameMap.js       mapa Leaflet
    Leaderboard.js   tabela rankingu
  lib/
    supabase.js      klient Supabase
public/
  poland.geo.json    granice Polski
supabase/
  schema.sql         tabele, funkcje SQL i uprawnienia
```

## Rozszerzenia

- **Limit czasu na rundę, który wpływa na punkty:** 7 sekund na rundę, a odpowiedź po czasie daje 0 punktów (liczone przez serwer).
- **Wdrożenie na Vercel:** _link do wdrożonej gry_.

## Znany problem

W `next.config.mjs` nie należy włączać `cacheComponents` ani `partialPrefetching` (Next.js 16). Te opcje ukrywają strony zamiast je niszczyć, a Leaflet nie radzi sobie z takim wznawianiem mapy (błędy `appendChild` i „Map container is being reused”).

## Bezpieczeństwo

- Plik `.env.local` jest w `.gitignore`, w repozytorium jest tylko `.env.example` z pustymi wartościami.
- Klucz `service_role` nie jest używany w aplikacji.
- Cała logika oceny i walidacji działa w bazie danych, a nie w przeglądarce.
