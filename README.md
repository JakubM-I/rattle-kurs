# Rattle: mini kurs (PL)

Nieoficjalny mini kurs języka **Rattle** od Anthropic, po polsku, dla programistów JS/TS, którzy nie znają Rusta.

Kurs prowadzi od podstaw Rusta (z porównaniami do TypeScriptu), przez kluczowe pojęcia Rattle (kontrakty, cele dowodowe, dowody w AnTT, niezmienniki, miary), po zaawansowane tematy: modele typów, IO, wątki, unsafe i granice zaufania. Każda lekcja ma quizy lub ćwiczenia.

## Uruchomienie

To statyczna strona bez zależności i bez kroku budowania.

```bash
python3 -m http.server 8765
```

Potem otwórz http://localhost:8765. Strona działa też na GitHub Pages: wystarczy wskazać gałąź `main` i katalog główny.

## Struktura

| Plik | Zawartość |
|---|---|
| `index.html` | Wszystkie lekcje |
| `assets/style.css` | Wygląd (jasny i ciemny motyw, wersja mobilna) |
| `assets/app.js` | Nawigacja, podświetlanie składni, quizy, zapisywanie postępu w `localStorage` |
| `WPROWADZENIE.md` | Krótkie wprowadzenie tekstowe i lista źródeł |

## Źródła

Treść oparto na oficjalnej dokumentacji z repozytorium [anthropics/rattle](https://github.com/anthropics/rattle) (Apache License 2.0, © 2026 Anthropic PBC): `README.md`, `rattle/docs/GUIDE.md`, `rattle/docs/REFERENCE.md`, `antt/docs/primer.md` i przykładowych programach. Fragmenty kodu z repozytorium są cytowane na tej licencji.

Rattle to *research preview*, więc składnia może się zmieniać. W razie rozbieżności rację ma oficjalne repozytorium.
