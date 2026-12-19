# Rattle: wprowadzenie dla początkujących

> Opracowane 19.12.2026 na podstawie oficjalnego repozytorium `anthropics/rattle`
> (README, `rattle/README.md`, `rattle/docs/GUIDE.md`). Język został opublikowany
> 17.12.2026, więc szczegóły mogą się szybko zmieniać. W razie wątpliwości rozstrzyga repozytorium.

## 1. Czym jest Rattle?

**Rattle** (pisane przez dwa „t”) to eksperymentalny język programowania od Anthropic,
wydany jako *research preview* na licencji Apache 2.0.

W skrócie: to **Rust z wbudowaną weryfikacją formalną**. Składnia, system typów,
borrow checker i biblioteka standardowa wzorują się na Ruście, ale do funkcji
dopisuje się **kontrakty** (`requires` / `ensures`), a kompilator **dowodzi**, że kod
je spełnia. Dowód sięga aż do bajtów pliku wykonywalnego x86.

Trzy cele projektu:

| Cel | Co to znaczy |
|---|---|
| **Poprawność** | Weryfikacja end-to-end: od kodu źródłowego aż po bajty działające na procesorze. Bezpieczeństwo pamięci jest domyślne, a w razie potrzeby można dowodzić pełnej poprawności funkcjonalnej. |
| **Szybka kompilacja** | Celem są buildy debug 10× szybsze niż w Ruście i mniej niż 100 ms od edycji do binarki w trybie przyrostowym. |
| **Szybkie binarki** | Zweryfikowany backend O3, konkurencyjny z LLVM O3. Nadaje się do programowania systemowego (jądra, sterowniki, runtime'y). |

Motywacja Anthropic: skoro coraz więcej kodu piszą modele językowe, potrzebny jest
sposób na *udowodnienie*, że ten kod jest poprawny, a nie tylko przetestowany.

### ⚠️ Status

- To **research preview**: projekt nie jest utrzymywany i nie przyjmuje kontrybucji.
- Nie przeszedł audytu bezpieczeństwa i ma **znane luki**. Nie używaj go produkcyjnie.
- Działa **tylko na x86-64 Linux** (z AVX2).

## 2. Z czego składa się repozytorium

| Folder | Zawartość |
|---|---|
| `rattle/` | Język: kompilator, logika programów, biblioteka standardowa, przykłady |
| `antt/` | **AnTT**, czyli teoria typów zależnych i asystent dowodzenia (podobny do Lean/Agdy). W nim pisze się kontrakty i dowody. |
| `x86-model/` | Formalny model procesora x86 i procesów Linuksa (w Lean i AnTT) |
| `skills/` | Dwa *Agent Skills* dla modeli AI (do wgrania np. do Claude Code) |

Uczysz się więc tak naprawdę **dwóch języków**: Rattle (kod) i AnTT (specyfikacje i dowody).

## 3. Pierwsze kroki: najprostszy start bez dowodów

Jeśli znasz Rusta, możesz zacząć od **dialektu Rust**: plik `.rs` albo atrybut
`#![dialect(Rust)]`. Kompilator sam udowodni bezpieczeństwo pamięci, często bez żadnej
pracy z Twojej strony:

```rattle
fn normalize(word: &str) -> String {
    word.chars()
        .filter(|c| c.is_alphabetic())
        .collect::<String>()
        .to_lowercase()
}
```

W tym dialekcie przepełnienia i wyjście poza zakres powodują panikę, jak w Ruście.
Masz gwarancję *bezpieczeństwa*, ale nie *poprawności*: program może nadal spanikować
albo zwrócić złą odpowiedź.

## 4. Kontrakty: serce języka

```rattle
#[total]
pub fn max(x: u8, y: u8) -> u8
    ensures { result ≡ specs.larger x y }
{
    if x < y { y } else { x }
}
```

- Treść w klamrach `{ ... }` to **zdanie w AnTT**. Nigdy się nie wykonuje, służy tylko do dowodu.
- W AnTT funkcje wywołuje się bez nawiasów: `specs.larger x y` ≈ `specs::larger(x, y)`.
- `result` to wartość zwracana, a `specs` to biblioteka AnTT Twojego crate'a (folder `specs/`).
- W kontraktach typy są matematyczne: `u8` to liczba naturalna `ℕ`, a `Vec` to lista.

Notacja: `≡` równość, `×` „i”, `⊎` „lub”, `→` implikacja, `ℤ` liczby całkowite.

### Klauzule i atrybuty

| Składnia | Znaczenie |
|---|---|
| (brak kontraktu) | Brak undefined behavior i brak IO poza argumentami. Funkcja może spanikować lub się zapętlić. |
| `requires { P }` | Każdy wywołujący musi **udowodnić** `P`. W runtime nic tego nie sprawdza. |
| `ensures { Q }` | Jeśli funkcja zwróci wartość, `Q` jest prawdziwe. |
| `#[never_panics]` | Funkcja nie panikuje. |
| `#[total]` | Nie panikuje i zawsze się kończy, więc nie robi IO. |
| `#[unconfined]` | Może robić dowolne IO (np. `println!`). |

### Referencje w kontraktach

- `&T`: `x.now` to wartość, na którą wskazuje.
- `&mut T`: `x.old` to wartość przed wywołaniem, a `x.new` wartość po zakończeniu pożyczki.

```rattle
pub fn push(&mut self, value: T)
    ensures { self.new ≡ self.old ++ [ value ] }
```

### Przykład: brak bounds-checka, bo wywołujący dowodzi indeksu

```rattle
#[total]
pub fn at(&self, index: usize) -> &T
    requires { index < length self.now }
    ensures { specs.IsAt self.now index result.now }
{
    unsafe { &*self.buffer.as_ptr().add(index) }
}
```

Nawet blok `unsafe` jest weryfikowany. Zweryfikowany program bez kodu obcego (FFI)
nie ma undefined behavior.

## 5. Dowody

Kompilator zamienia każdą funkcję na listę **celów** (*goals*). Te rutynowe zamyka sam,
a resztę zostawia Tobie: piszesz je w AnTT w folderze `proofs/`.

```antt
from RattleGenerated.Prelude use ThisTarget
mod proofs ⦃this_target : ThisTarget⦄ where

use Rattle.a.crate.needs as needs
from std.Logic use inl, inr

pub max {𝓁} : needs.max-needs {𝓁}
max = record { returns = λ known. elim known.if-x-y.branch
                 [ inl way ↦ grind_qf | inr way ↦ grind_qf ] }
```

Jak to czytać:
- `needs.max-needs` to typ rekordu wygenerowany przez kompilator, z jednym polem na każdy cel.
  **Dowód to wartość tego typu**, więc dowodzenie przypomina wypełnianie struktury.
- `λ known. ...` to domknięcie, a `known` zawiera fakty dostępne w danym miejscu kodu.
- `elim` działa jak `match` po gałęziach `if`. `grind_qf` to taktyka, która sama szuka
  dowodu z równości i arytmetyki.

Przydatne triki:
- `?` w miejscu niedokończonego dowodu sprawia, że build wypisze, czego tam brakuje.
- Domyślna taktyka w `proofs/Lib.antt` próbuje zamknąć wszystkie cele automatycznie:
  ```antt
  pub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic
  ```
- `prove! { left + right < 256 };` w ciele funkcji dodaje fakt pośredni (`known.prove`).
- Pętle wymagają **niezmienników** (*invariants*), a terminacja wymaga **miary** (*measure*).
  Oba trafiają do `proofs/Invariants.antt`.

## 6. Najważniejsze różnice względem Rusta

| Temat | Rust | Rattle |
|---|---|---|
| Przepełnienie, indeks poza zakresem | panika lub wrap | **obowiązek dowodu** (wrap tylko przez `wrapping_add` itp.) |
| Floaty | NaN dozwolony | arytmetyka wymaga dowodu, że wynik nie jest NaN (`MaybeNan<f64>` gdy NaN jest dozwolony) |
| Typy domyślnie | afiniczne (można porzucić) | **liniowe**: wartość trzeba zużyć dokładnie raz. `#[derive(Drop)]` przywraca zachowanie z Rusta. |
| Panika | unwinding | **abort** (`SIGILL`), destruktory się nie wykonują |
| Monomorfizacja | zawsze | opcjonalna (jak w Swifcie) |
| `str`, `[T]`, `dyn Trait` | typy unsized | nie istnieją jako typy; `&[T]`, `Box<dyn Trait>` to struktury biblioteczne |
| Mutex | może się zakleszczyć | `Mutex<T, Leveled>` pozwala udowodnić brak deadlocków |
| Pinning | biblioteka (`Pin`) | część języka: `&pin mut T` |
| Implementacje traitów | jedna na typ | możliwe **nazwane impl-e**: `impl Ord for Point as ByX` |
| Ręczne `PartialEq`/`Ord` | bez weryfikacji | trzeba udowodnić prawa (np. przechodniość) |

Typy też mogą mieć kontrakty: **niezmienniki** (pola `ghost`) i **modele** (matematyczna
wartość typu widziana w kontraktach), przez trait `std::marker::Model`.

## 7. Struktura crate'a

```
moj_crate/
├── src/          # kod i kontrakty (.rt; kod bez kontraktów może być w .rs)
├── specs/        # definicje używane w kontraktach (AnTT)
├── proofs/       # dowody (AnTT)
├── lemmas/       # dowody do importu przez inne crate'y
└── BUILD.bazel   # rattle_library / rattle_binary
```

```python
load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "program",
    deps = ["@rattle//library/std"],
)
```

Build systemem jest **Bazel**. Menedżera pakietów nie ma. Build = weryfikacja: jeśli
jakikolwiek dowód nie przechodzi, build się nie udaje.

## 8. Instalacja (uwaga: na macOS nie zadziała natywnie)

Wymagania: **x86-64 Linux z AVX2**, 16 GiB RAM (32 GiB do bootstrapu), ~10 GB dysku,
gcc, rustup, Bazelisk jako `bazel`, Bash ≥ 4.4, GNU coreutils ≥ 8.31.

Na Macu potrzebujesz zdalnej maszyny lub VM z Linuksem x86-64 (na Apple Silicon
najprościej użyć serwera w chmurze, bo emulacja x86 z AVX2 będzie bardzo wolna).

```sh
git clone https://github.com/anthropics/rattle
cd rattle/rattle
(cd ../antt && rustup target add x86_64-unknown-linux-musl)
./bootstrap.sh          # 4–6 godzin na 12 rdzeniach; wynik w build/rattle
```

Pierwszy program:

```sh
echo hello | bazel run //tests/programs/cat   # udowodnij program kopiujący wejście i uruchom go
bazel test //tests/runner/stack:stack_test    # uruchom funkcje #[test] crate'a
```

Szybka iteracja:
- `bazel run //PAKIET:NAZWA.dev` sprawdza przyrostowo tylko to, co się zmieniło.
- `rattle build --unproved --watch` pomija dowody. Jest najszybszy, ale **nie daje żadnych gwarancji**.

## 9. Proponowana ścieżka nauki

1. **Odśwież Rusta** (ownership, borrowing, traity): *The Rust Book*.
2. Przeczytaj `rattle/docs/GUIDE.md`, który jest głównym przewodnikiem.
3. Przeczytaj `antt/docs/primer.md`, czyli wprowadzenie do AnTT.
4. Zbuduj kompilator i uruchom `tests/programs/cat`.
5. Przejrzyj małe programy w `rattle/tests/first_programs/` (np. `word_frequency`, `bank`)
   i `rattle/tests/programs/` (np. `separate`, `vec`, `counter`).
6. Napisz własną funkcję w dialekcie Rust, a potem dodaj do niej `ensures` i dowód.
7. Sięgaj do `rattle/docs/REFERENCE.md` (pełne reguły) i `BY_HAND.md` (ręczne dowody
   w logice separacji, potrzebne przy surowych wskaźnikach).
8. Dla ambitnych: duże przykłady `examples/exprc`, `examples/zlib`, `examples/ray_tracer`.
9. Pomocne będzie też podstawowe Lean lub Agda (np. *Theorem Proving in Lean 4*),
   bo AnTT jest do nich podobny.

## 10. Źródła

**Oficjalne (najważniejsze):**
- Repozytorium: https://github.com/anthropics/rattle
- Przewodnik: https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md
- Referencja: https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md
- Ręczne dowody: https://github.com/anthropics/rattle/blob/main/rattle/docs/BY_HAND.md
- Makra: https://github.com/anthropics/rattle/blob/main/rattle/docs/MACROS.md
- Model zagrożeń: https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md
- Primer AnTT: https://github.com/anthropics/rattle/blob/main/antt/docs/primer.md
- Skille dla AI: https://github.com/anthropics/rattle/tree/main/skills

**Artykuły (wtórne, z 18–19.12.2026):**
- https://www.systemdesign.academy/explained/anthropic-rattle
- https://xiaohu.ai/en/article/anthropic-rattle/
- https://officechai.com/ai/anthropic-releases-rattle-a-rust-like-language-built-to-prove-ai-written-code-is-correct/
- https://www.nacionale.com/en/articles/what-is-anthropic-rattle-programming-language-rust-verified-code-explained
- https://claudefolio.com/blog/what-is-rattle-anthropic-rust-like-language
