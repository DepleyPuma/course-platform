---
name: pr-review
description: Robi review całego diffa bieżącego brancha względem brancha bazowego, od którego został odbity - poprawność, security, zgodność z konwencjami projektu, czytelność i estetyka kodu. Używaj, gdy użytkownik prosi o "PR review", "review brancha", "sprawdź moje zmiany przed PR-em / mergem" lub wpisuje /pr-review.
argument-hint: "[branch-bazowy]"
---

# PR Review

Sprawdź zmiany z bieżącego brancha tak, jak zrobiłby to uważny senior z tego projektu. Raport ma odpowiedzieć na dwa pytania: czy można to mergować i co trzeba wcześniej poprawić.

Review jest tylko do odczytu. Nie edytuj plików, nie commituj i nie publikuj komentarzy na GitHubie, chyba że użytkownik o to poprosi.

## 1. Zbierz zmiany

Uruchom z katalogu repo, z opcjonalnym argumentem użytkownika (branch bazowy):

```bash
bash "${CLAUDE_SKILL_DIR}/scripts/collect-diff.sh" $ARGUMENTS
```

Git nie zapisuje, od czego odbito branch, więc skrypt ustala bazę w kolejności: argument, baza PR-a na GitHubie, domyślny branch. Wypisuje merge-base, commity, listę plików i gotową komendę do diffa.

- `UWAGA` o bliższym branchu: branch mógł zostać odbity od innego feature brancha. Jeśli historia commitów to potwierdza, uruchom skrypt ponownie z tym branchem. Jeśli nie, zostaw bazę i wspomnij o tym w raporcie.
- Brak commitów względem bazy: powiedz to wprost i sprawdź tylko zmiany niezacommitowane. Jeśli ich też nie ma, zakończ. Nie szukaj na siłę czegoś innego do review.
- Zmiany niezacommitowane i pliki nieśledzone też sprawdź, ale oznacz w raporcie jako „niezacommitowane", bo nie trafią jeszcze do PR-a. Nie cytuj wartości sekretów.

Przeczytaj cały diff. Jeśli jest duży, czytaj go plik po pliku zamiast polegać na uciętym wyniku. Lockfile pomiń, ale sprawdź, czy zmiany w `package.json` są zamierzone.

## 2. Poznaj kontekst

- Przeczytaj konwencje zapisane w repo, jeśli istnieją: `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `.cursor/rules/`, `docs/`.
- Przeczytaj [references/conventions.md](references/conventions.md). To konwencje odczytane z kodu; przy sprzeczności wygrywają pliki z repo.
- Zmienione pliki otwieraj w całości. Sam diff nie pokazuje, czy funkcja obok już robi to samo albo czy wyżej jest sprawdzenie uprawnień.
- Gdy zmienia się sygnatura, typ lub zachowanie eksportu, znajdź wszystkie miejsca użycia.

## 3. Uruchom automatyczne sprawdzenia

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm exec prettier --check <zmienione pliki>
```

Prettiera uruchamiaj tylko na zmienionych plikach, bo starsze pliki w repo nie są sformatowane. Jeśli coś nie daje się uruchomić, napisz to w raporcie. Błędy, których branch nie wprowadził, nie są uwagami do tego PR-a.

## 4. Sprawdź zmiany

Kolejność odpowiada wadze:

1. **Poprawność** - błędy logiczne, przypadki brzegowe (null, pusta lista, błąd zapytania), wyścigi, nieobsłużone błędy, regresje w miejscach użycia.
2. **Security** - patrz niżej.
3. **Konwencje projektu** - odstępstwa od zapisanych reguł i od `conventions.md`.
4. **Klarowność i czytelność** - nazwy, które nie mówią, co robią; funkcje robiące kilka rzeczy; głębokie zagnieżdżenia; duplikacja kodu, który już jest w repo; zbędna abstrakcja.
5. **Estetyka** - martwy kod, zapomniane `console.log`, zakomentowane fragmenty, literówki, niespójny układ. To, co naprawia Prettier, zbierz w jedną uwagę.
6. **Wydajność** - tylko realne problemy: zapytania w pętli, sekwencyjne `await` zamiast `Promise.all`, zbędne `"use client"` wysoko w drzewie.
7. **Testy i opis** - ryzykowna logika bez testu, zmiany niezwiązane z celem brancha.

### Security w tym projekcie

Next.js z Supabase. Każda wyeksportowana funkcja w pliku `"use server"` może być publicznym endpointem, więc strona z ochroną w layoucie jej nie zabezpiecza.

- Czy akcja sama sprawdza uprawnienia (`requireAdmin()` lub `getAuthUser()`), zanim cokolwiek odczyta lub zapisze?
- Czy id użytkownika pochodzi z sesji, a nie z argumentu lub formularza?
- Czy dane z `FormData` i argumentów są walidowane na serwerze? Typy TypeScript i rzutowanie `as` niczego nie sprawdzają w runtime.
- Czy `update`/`upsert` nie przyjmuje całego obiektu od klienta, np. z `role`?
- Czy nowe tabele mają RLS, a polityki i granty nie są zbyt szerokie? Czy migracja jest bezpieczna dla istniejących danych?
- Czy `select("*")` nie oddaje klientowi zbędnych danych? Czy treści `draft` nie są dostępne dla zwykłych użytkowników?
- Czy adres przekierowania z parametru URL jest ograniczony do własnej domeny?
- Czy do logów, klienta lub repo nie trafiają tokeny, hasła, dane osobowe ani sekrety? Czy sekret nie ma prefiksu `NEXT_PUBLIC_`?
- Czy treść od użytkownika nie trafia do `dangerouslySetInnerHTML` lub `href` bez kontroli?
- Pliki w Storage: typ, rozmiar, ścieżka, publiczny czy prywatny bucket?

## 5. Zweryfikuj uwagi

Fałszywy alarm kosztuje autora czas i zaufanie do całego review. Przed wpisaniem uwagi do raportu:

- Wróć do kodu i potwierdź, że problem naprawdę występuje. Opisz konkretną sytuację, w której coś pójdzie źle.
- Jeśli zależy od czegoś, czego nie widzisz (np. polityk RLS w bazie), zapisz go w „Do sprawdzenia", a nie jako fakt.
- Upewnij się, że problem wprowadza lub pogarsza ten branch. Poważne zastane problemy w dotkniętych plikach podaj osobno.
- Odrzuć uwagi, które są tylko kwestią gustu i nie wynikają z konwencji.

## 6. Napisz raport

Po polsku, w tym formacie. Puste sekcje pomiń.

```markdown
## PR Review: `<branch>` → `<baza>`

**Werdykt:** ✅ Można mergować | ⚠️ Można po drobnych poprawkach | ❌ Wymaga zmian
<1-2 zdania: co robi ta zmiana i dlaczego taki werdykt>

### 🔴 Do poprawy przed mergem
**1. <krótki tytuł>** · `ścieżka/plik.ts:42` · <kategoria>
<co jest nie tak i kiedy to wystąpi>
**Poprawka:** <konkretnie, z krótkim fragmentem kodu, jeśli pomaga>

### 🟡 Warto poprawić
### 🔵 Drobiazgi
<po jednej linii na uwagę>

### Do sprawdzenia
### Zastane problemy (spoza tego brancha)

### Sprawdzenia
lint: … · typy: … · prettier: …
```

- 🔴 to błędy, luki bezpieczeństwa, utrata danych i niedziałający build. Samo odstępstwo od stylu nigdy nie jest 🔴.
- Każda uwaga ma plik i linię z aktualnej wersji pliku.
- Tę samą uwagę z wielu miejsc podaj raz, z listą miejsc.
- Jeśli kod jest dobry, raport ma być krótki. Nie dopisuj uwag, żeby go wypełnić.

Jeśli są uwagi, na końcu zapytaj, które z nich poprawić.
