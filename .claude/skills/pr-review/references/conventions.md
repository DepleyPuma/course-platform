# Konwencje projektu

Odczytane z istniejącego kodu. Gdy konwencja się zmieni, zaktualizuj ten plik.

## Struktura

- `src/app` - routing; grupy `(auth)` i `(protected)`. Strony pobierają dane i składają widok.
- `src/actions` - Server Actions w plikach `*.actions.ts`; akcje panelu admina w `src/actions/admin`.
- `src/components/<obszar>` - komponenty obszaru (`admin`, `course`, `settings`, `auth`); współdzielone bezpośrednio w `src/components`; prymitywy (głównie shadcn) w `src/components/ui`.
- `src/hooks` - hooki `useXxx.ts`. `src/lib/supabase` - klienci Supabase i upload. `src/utils` - funkcje pomocnicze, stałe i wspólne typy (`types.ts`).
- Importy przez alias `@/`.

## Server Actions

- Zwracają `ActionResult<T>` lub, dla formularzy z `useActionState`, `FormState`. Nie rzucają wyjątków do UI.
- Akcje admina zaczynają od `requireAdmin()`, a akcje użytkownika od `getAuthUser()`.
- Błąd zapytania zamieniają na komunikat po polsku zrozumiały dla użytkownika, bez surowego `error.message`.
- Po mutacji wywołują `revalidatePath` dla wszystkich widoków, które pokazują zmienione dane.
- `redirect()` działa przez wyjątek. Wywołuj go poza `try`, a w `catch` przepuszczaj: `if (isRedirectError(error)) throw error;`. Dotyczy to też funkcji, które przekierowują pośrednio, np. `getAuthUser()` i `requireAdmin()`. Część starszych akcji tego nie robi; nie kopiuj tego wzorca.
- Na serwerze używaj `createServerSupabase()`, w przeglądarce `createClient()`.

## Komponenty

- Domyślnie Server Components; `"use client"` tylko przy stanie, efektach i zdarzeniach.
- Komponenty mają eksport nazwany, a strony w `app/` domyślny. Plik nazywa się jak komponent (PascalCase); wyjątkiem jest `components/ui` (kebab-case).
- Po pobraniu danych najpierw sprawdź `!result.success` i wcześnie zwróć `<ErrorMessage>`.
- Niezależne zapytania uruchamiaj przez `Promise.all`.
- Wynik akcji w kliencie pokazuj przez `toast` z `sonner`.
- Złożoną logikę formularza wydzielaj do hooka, jak w `LessonForm` i `useLessonForm`.
- Nie dodawaj profilaktycznie `useMemo`/`useCallback`; React Compiler jest włączony w `next.config.ts`.

## Styl i nazewnictwo

- Prettier z domyślnymi ustawieniami i sortowaniem klas Tailwind.
- Kolory marki przez `brand`, `brand-hover`, `brand-subtle`, nie przez kod hex.
- Teksty w UI po polsku, nazwy w kodzie po angielsku. Pola z bazy zostają w `snake_case`.
- Funkcje obsługi zdarzeń: `handleXxx`; propsy: `onXxx`; wartości logiczne: `isXxx`.
- Typy ról, statusów i rodzajów lekcji bierz z `@/utils/types` zamiast wpisywać ponownie.

## Baza danych

- Zmiany schematu i uprawnień jako migracje w `supabase/migrations/<timestamp>_<opis>.sql`.

## Nie zgłaszaj

Tu kod jest niejednolity i nie ma ustalonej reguły:

- komponent jako `function` czy funkcja strzałkowa,
- nazwa typu propsów (`XxxProps`, `XxxTypeProps`, `Props`),
- `type` czy `interface`,
- kolejność importów.
