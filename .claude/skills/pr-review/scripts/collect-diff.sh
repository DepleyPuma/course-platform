#!/usr/bin/env bash
# Ustala branch bazowy i wypisuje zakres zmian do review.
# Użycie: collect-diff.sh [branch-bazowy]
# Nie zmienia plików ani lokalnych branchy; odświeża tylko refy origin/*.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
branch=$(git branch --show-current)

git fetch --quiet origin 2>/dev/null ||
  echo "UWAGA: git fetch nie powiódł się, origin/* może być nieaktualne."

# Wersja zdalna ma pierwszeństwo, bo lokalny branch bazowy bywa nieaktualny.
resolve() {
  local ref
  for ref in "refs/remotes/origin/$1" "$1"; do
    if git rev-parse --verify --quiet "$ref^{commit}" >/dev/null; then
      echo "${ref#refs/remotes/}"
      return
    fi
  done
  return 1
}

default=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD || true)
default=${default#origin/}
default=${default:-main}

if [ -n "${1:-}" ]; then
  name=$1 source="podany argument"
elif name=$(gh pr view --json baseRefName --jq .baseRefName 2>/dev/null) && [ -n "$name" ]; then
  source="baza PR-a na GitHubie"
else
  name=$default source="domyślny branch"
fi

if ! base=$(resolve "$name"); then
  echo "BŁĄD: nie znaleziono brancha bazowego '$name'." >&2
  exit 1
fi
if ! merge_base=$(git merge-base "$base" HEAD); then
  echo "BŁĄD: '$base' i HEAD nie mają wspólnej historii." >&2
  exit 1
fi
ahead=$(git rev-list --count "$merge_base..HEAD")

echo "BRANCH:     ${branch:-(detached HEAD)}"
echo "BAZA:       $base ($source)"
echo "MERGE-BASE: $merge_base"
echo "COMMITY:    $ahead"

# Branch odbity od innego feature brancha: szukaj bliższego punktu rozejścia.
if [ "$source" = "domyślny branch" ] && [ "$ahead" -gt 0 ]; then
  closest="" closest_ahead=$ahead
  while read -r ref; do
    case "$ref" in "$branch" | "origin/$branch" | origin | origin/HEAD) continue ;; esac
    # Branch zawierający HEAD jest potomkiem, a nie bazą.
    git merge-base --is-ancestor HEAD "$ref" && continue
    candidate=$(git merge-base "$ref" HEAD) || continue
    count=$(git rev-list --count "$candidate..HEAD")
    if [ "$count" -lt "$closest_ahead" ]; then
      closest=$ref closest_ahead=$count
    fi
  done < <(git for-each-ref --format='%(refname:short)' refs/remotes/origin refs/heads)
  if [ -n "$closest" ]; then
    echo "UWAGA: bliższy branch to '$closest' ($closest_ahead commitów różnicy). Możliwe, że to on jest bazą."
  fi
fi

if [ "$ahead" -eq 0 ]; then
  echo "UWAGA: brak commitów względem bazy (branch jest już zmergowany albo nowy)."
else
  echo
  echo "== Commity"
  git log --oneline --no-decorate "$merge_base..HEAD"
  echo
  echo "== Pliki w PR"
  git diff --stat=160 "$merge_base" HEAD
  echo
  echo "DIFF: git diff $merge_base HEAD -- . ':(exclude)pnpm-lock.yaml'"
fi

if [ -n "$(git status --porcelain)" ]; then
  echo
  echo "== Niezacommitowane (podgląd: git diff HEAD)"
  git status --short --untracked-files=all
fi
