# Prywatna treść kursu i pliki PDF

## Jak to działa

- Moduły i lekcje czyta tylko zalogowany użytkownik, gdy lekcja **i** jej moduł
  są opublikowane (RLS). Administrator zarządza też szkicami, ale widok `/course`
  pokazuje mu to samo co uczestnikowi.
- `lessons.pdf_path` przechowuje ścieżkę obiektu w prywatnym buckecie
  `lessons_materials`, nigdy URL ani podpis.
- Ramka PDF wskazuje na `/course/<moduł>/<lekcja>/pdf` albo
  `/admin/modules/<moduł>/lessons/<lekcja>/pdf`. Każde żądanie sprawdza sesję
  i dostęp, a potem przekierowuje do nowego podpisanego linku na 15 minut.
- Podpisuje wyłącznie serwer kluczem `SUPABASE_SECRET_KEY`. Żadna sesja
  użytkownika, także administratora, nie może czytać, listować ani podpisywać
  plików. Administrator może tylko dodawać i usuwać obiekty.
- Przeglądarka wysyła nowy plik prosto do Storage, a do formularza przekazuje
  tylko identyfikator. Ścieżkę buduje serwer.

Podpis wygasa po 15 minutach. Wczytany dokument pozostaje widoczny, a pamięć
przeglądarki lub CDN może jeszcze zwrócić zapisaną odpowiedź. „Wczytaj ponownie”
lub odświeżenie strony ponownie sprawdza dostęp i tworzy nowy link. W tle nic
się nie odnawia. Do wygaśnięcia podpisu link działa dla każdego, kto go ma,
także po wylogowaniu lub cofnięciu dostępu.

## Konfiguracja

`SUPABASE_SECRET_KEY` (klucz `sb_secret_…`) ustaw tylko w hostingu, dla środowiska
Production, jako zmienną poufną. Nie dodawaj prefiksu `NEXT_PUBLIC_`. Klucz omija
RLS. Bez niego PDF-y zwracają komunikat o błędzie, a reszta aplikacji działa.

## Wdrożenie

Migracje uruchamiaj **pojedynczo**, w tej kolejności. Nie używaj
`supabase db push`, bo zastosuje wszystkie naraz i stara aplikacja straci PDF-y.
Każda migracja najpierw sprawdza stan bazy i w razie niezgodności niczego nie
zmienia. Od kroku 3 do końca kroku 5 nie edytuj lekcji PDF.

1. `20261215190000_restrict_course_content_reads.sql` zamyka treść przed
   niezalogowanymi. Działa ze starą aplikacją.
2. Dodaj `SUPABASE_SECRET_KEY` w hostingu.
3. `20261215190100_add_lesson_pdf_path.sql` dodaje i wypełnia `pdf_path`.
   `pdf_url` pozostaje bez zmian.
4. Wdróż nową aplikację i sprawdź oba PDF-y. Podpisywanie działa też na jeszcze
   publicznym buckecie.
5. `20261215190200_make_lessons_materials_private.sql` zamyka bucket i bezpośredni
   odczyt. Od tej chwili stare publiczne linki nie działają.
6. Wykonaj test poniżej, a potem w panelu podmień oba dotychczasowe PDF-y na te
   same pliki. Sprawdź, czy podmiana usunęła stare obiekty: to ich usunięcie
   odcina poprzednie podpisane linki u źródła i pozwala unieważnić cache CDN.
   Kopie już pobrane mogą pozostać. Najpierw zachowaj lokalne kopie.

Kolumnę `pdf_url` można usunąć później, osobną zmianą razem z `pdf_url: null`
w `updateLessonAction`.

## Test na produkcji bez publikowania danych

Użyj pustego, syntetycznego PDF-a w szkicu lekcji w szkicu modułu.

1. Podgląd administratora otwiera plik.
2. Zwykłe konto dostaje 403 dla adresu podglądu i 404 dla adresu `/course/…/pdf`.
3. Okno prywatne bez sesji dostaje 401.
4. `/storage/v1/object/public/lessons_materials/<ścieżka>` nie zwraca pliku. Sprawdź
   tak też oba stare linki, z dodatkowym `?x=1` i bez niego (pamięć CDN).
5. Podpisany link otwarty ponownie po 16 minutach nie zwraca pliku. CDN Supabase
   może trzymać odpowiedzi dłużej niż token, a lokalny stack nie ma CDN.
6. Zmień typ lekcji na tekst (to usuwa plik), a potem usuń szkic.

## Wycofanie

Nigdy nie ustawiaj ponownie `public = true`.

- **Przed krokiem 5:** można wrócić do starej aplikacji. Dla lekcji PDF zmienionych
  w nowej trzeba odtworzyć `pdf_url` z `pdf_path`.
- **Po kroku 5:** napraw nową aplikację lub sekret. Stara aplikacja też się
  uruchomi, ale bez PDF-ów; pliki pozostaną zamknięte.
- **Krok 1:** jeśli uczestnicy nie widzą opublikowanych lekcji, można zdjąć tylko
  warunek modułu, bez przywracania dostępu niezalogowanym:

  ```sql
  alter policy "Authenticated can view published lessons" on public.lessons
    to authenticated using (status = 'published');
  ```

## Testy lokalne

Wymagają Dockera i jednorazowego stacka Supabase (`supabase init && supabase start`
w pustym katalogu poza repozytorium). Test przyjmuje wyłącznie adres
`127.0.0.1` i odmawia uruchomienia na zastanym schemacie kursu lub istniejących
kontach.

```bash
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...  # z wyniku supabase start
export SUPABASE_SECRET_KEY=...                   # z wyniku supabase start
export NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3111
export TEST_DB_CONTAINER=supabase_db_<nazwa>
pnpm build && pnpm start -H 127.0.0.1 -p 3111 &
node --test supabase/tests/private_lesson_pdfs.test.mjs
```
