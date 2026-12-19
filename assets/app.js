// Rattle: mini kurs — nawigacja, podświetlanie składni, ćwiczenia, postęp
(function () {
  "use strict";

  const STORE_KEY = "rattle-course-done-v1";

  // ---------- podświetlanie składni ----------
  const KEYWORDS = {
    rattle: "fn let mut pub struct enum impl trait for in if else match while loop return use mod as where self Self unsafe async await move const static ref dyn type requires ensures ghost true false break continue crate super pin total_if panics_only_if canceled always io spec",
    rust: "fn let mut pub struct enum impl trait for in if else match while loop return use mod as where self Self unsafe async await move const static ref dyn type true false break continue crate super",
    ts: "const let var function return if else for of in while interface type class new null undefined export import from true false throw try catch async await extends implements readonly",
    antt: "from use mod pub where abbrev record elim data let in mutual unfolding axiom",
    sh: "",
    bazel: "load",
  };
  const BUILTIN_TYPES = new Set(
    "u8 u16 u32 u64 usize i8 i16 i32 i64 isize f32 f64 bool char str String Vec Option Result Box Some None Ok Err number string boolean void never Array Promise Error".split(" ")
  );

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlight(src, lang) {
    const kw = new Set((KEYWORDS[lang] || "").split(" ").filter(Boolean));
    const comment = lang === "antt" ? "--[^\\n]*" : lang === "sh" || lang === "bazel" ? "#[^\\n]*" : "\\/\\/[^\\n]*";
    const parts = [
      "(" + comment + ")", // 1 komentarz
      '("(?:\\\\.|[^"\\\\])*")', // 2 napis
      lang === "rattle" || lang === "rust" ? "(#!?\\[[^\\]\\n]*\\])" : "(\\uFFFF)", // 3 atrybut
      "(\\b\\d[\\d_]*(?:\\.\\d+)?\\b)", // 4 liczba
      "([A-Za-z_][A-Za-z0-9_]*!?)", // 5 identyfikator
      "([≡×⊎→λℕℤ⊤⊥↦∷≤⦃⦄𝓁∀◌]+)", // 6 symbole matematyczne
    ];
    const re = new RegExp(parts.join("|"), "gu");
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(src))) {
      out += escapeHtml(src.slice(last, m.index));
      const t = escapeHtml(m[0]);
      if (m[1]) out += '<span class="tok-com">' + t + "</span>";
      else if (m[2]) out += '<span class="tok-str">' + t + "</span>";
      else if (m[3]) out += '<span class="tok-attr">' + t + "</span>";
      else if (m[4]) out += '<span class="tok-num">' + t + "</span>";
      else if (m[5]) {
        const word = m[5];
        if (kw.has(word)) out += '<span class="tok-kw">' + t + "</span>";
        else if (word.endsWith("!") && lang !== "antt") out += '<span class="tok-attr">' + t + "</span>";
        else if (BUILTIN_TYPES.has(word) || (/^[A-Z]/.test(word) && lang !== "sh")) out += '<span class="tok-type">' + t + "</span>";
        else out += t;
      } else if (m[6]) out += '<span class="tok-math">' + t + "</span>";
      last = re.lastIndex;
    }
    out += escapeHtml(src.slice(last));
    return out;
  }

  function dedent(text) {
    const lines = text.replace(/^\n+/, "").replace(/\s+$/, "").split("\n");
    const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
    const min = indents.length ? Math.min(...indents) : 0;
    return lines.map((l) => l.slice(min)).join("\n");
  }

  const LANG_LABEL = { rattle: "Rattle", rust: "Rust", ts: "TypeScript", antt: "AnTT", sh: "Terminal", bazel: "Bazel" };

  function buildCode(script, { lines = false } = {}) {
    const lang = script.dataset.lang || "rattle";
    const src = dedent(script.textContent);
    const pre = document.createElement("pre");
    pre.className = "code";
    const label = document.createElement("span");
    label.className = "lang";
    label.textContent = script.dataset.label || LANG_LABEL[lang] || lang;
    const code = document.createElement("code");
    const html = highlight(src, lang);
    if (lines) {
      code.innerHTML = html
        .split("\n")
        .map((l, i) => '<span class="line" data-n="' + (i + 1) + '">' + (l || " ") + "</span>")
        .join("");
    } else {
      code.innerHTML = html;
      const copy = document.createElement("button");
      copy.className = "copy";
      copy.type = "button";
      copy.textContent = "Kopiuj";
      copy.addEventListener("click", () => {
        navigator.clipboard.writeText(src).then(() => {
          copy.textContent = "Skopiowano";
          setTimeout(() => (copy.textContent = "Kopiuj"), 1400);
        });
      });
      pre.appendChild(copy);
    }
    pre.prepend(label);
    pre.appendChild(code);
    script.replaceWith(pre);
    return pre;
  }

  // ---------- ćwiczenia ----------
  function exHead(el, text) {
    const head = document.createElement("div");
    head.className = "ex-head";
    head.textContent = text;
    el.prepend(head);
  }

  function setupQuiz(el) {
    exHead(el, "✦ Sprawdź się");
    const answer = Number(el.dataset.answer);
    const buttons = [...el.querySelectorAll(".options button")];
    const fb = el.querySelector(".feedback");
    buttons.forEach((btn, i) => {
      btn.type = "button";
      btn.addEventListener("click", () => {
        const ok = i === answer;
        btn.classList.add(ok ? "correct" : "wrong");
        if (ok) {
          buttons.forEach((b) => (b.disabled = true));
        }
        if (fb) {
          fb.classList.add("show");
          let v = fb.querySelector(".verdict");
          if (!v) {
            v = document.createElement("span");
            fb.prepend(v);
          }
          v.className = "verdict " + (ok ? "ok" : "bad");
          v.textContent = ok ? "Dobrze! " : "Jeszcze nie. Spróbuj ponownie. ";
          fb.querySelectorAll(".expl").forEach((e) => (e.style.display = ok ? "" : "none"));
        }
      });
    });
    if (fb) {
      // treść wyjaśnienia pokazujemy dopiero po poprawnej odpowiedzi
      [...fb.childNodes].forEach((n) => {
        const span = document.createElement("span");
        span.className = "expl";
        span.style.display = "none";
        fb.replaceChild(span, n);
        span.appendChild(n);
      });
    }
  }

  function setupPick(el) {
    exHead(el, "✦ Wskaż linie");
    const correct = new Set(el.dataset.lines.split(",").map((s) => Number(s.trim())));
    const script = el.querySelector('script[type="text/x-code"]');
    const pre = buildCode(script, { lines: true });
    const lines = [...pre.querySelectorAll(".line")];
    const fb = el.querySelector(".feedback");
    let checked = false;
    lines.forEach((ln) =>
      ln.addEventListener("click", () => {
        if (checked) return;
        ln.classList.toggle("sel");
      })
    );
    const reset = () => {
      checked = false;
      lines.forEach((l) => l.classList.remove("sel", "hit", "miss", "missed"));
      fb.classList.remove("show");
    };
    el.querySelector(".check").addEventListener("click", () => {
      checked = true;
      let hits = 0, wrong = 0, missed = 0;
      lines.forEach((l) => {
        const n = Number(l.dataset.n);
        const sel = l.classList.contains("sel");
        l.classList.remove("sel");
        if (sel && correct.has(n)) { l.classList.add("hit"); hits++; }
        else if (sel) { l.classList.add("miss"); wrong++; }
        else if (correct.has(n)) { l.classList.add("missed"); missed++; }
      });
      let v = fb.querySelector(".verdict");
      if (!v) { v = document.createElement("p"); fb.prepend(v); }
      const ok = wrong === 0 && missed === 0;
      v.className = "verdict " + (ok ? "ok" : "bad");
      v.textContent = ok
        ? "Bezbłędnie! Wszystkie " + hits + " linie znalezione."
        : "Trafione: " + hits + ", błędnie zaznaczone: " + wrong + ", pominięte (żółte): " + missed + ".";
      fb.classList.add("show");
    });
    el.querySelector(".reset").addEventListener("click", reset);
  }

  function setupWrite(el) {
    exHead(el, "✦ Ćwiczenie");
    const btn = el.querySelector(".show-solution");
    const sol = el.querySelector(".solution");
    btn.addEventListener("click", () => {
      sol.classList.toggle("show");
      btn.textContent = sol.classList.contains("show") ? "Ukryj rozwiązanie" : "Pokaż rozwiązanie";
    });
  }

  // ---------- nawigacja i postęp ----------
  const lessons = [...document.querySelectorAll(".lesson")];
  const nav = document.querySelector(".nav");
  const done = new Set(JSON.parse(localStorage.getItem(STORE_KEY) || "[]"));

  function saveDone() {
    localStorage.setItem(STORE_KEY, JSON.stringify([...done]));
  }

  function buildNav() {
    let part = null;
    lessons.forEach((sec, i) => {
      if (sec.dataset.part && sec.dataset.part !== part) {
        part = sec.dataset.part;
        const h = document.createElement("div");
        h.className = "nav-part";
        h.textContent = part;
        nav.appendChild(h);
      }
      const a = document.createElement("a");
      a.href = "#" + sec.id;
      a.dataset.id = sec.id;
      a.innerHTML = '<span class="num"><span>' + i + "</span></span><span></span>";
      a.lastChild.textContent = sec.dataset.title;
      a.addEventListener("click", () => document.querySelector(".sidebar").classList.remove("open"));
      nav.appendChild(a);
    });
  }

  function buildFooters() {
    lessons.forEach((sec, i) => {
      const foot = document.createElement("div");
      foot.className = "lesson-foot";
      const mark = document.createElement("button");
      mark.className = "btn mark-done";
      mark.type = "button";
      mark.dataset.id = sec.id;
      mark.addEventListener("click", () => {
        if (done.has(sec.id)) done.delete(sec.id);
        else done.add(sec.id);
        saveDone();
        refreshProgress();
      });
      const navbtns = document.createElement("div");
      navbtns.className = "navbtns";
      if (i > 0) {
        const prev = document.createElement("a");
        prev.className = "btn";
        prev.href = "#" + lessons[i - 1].id;
        prev.textContent = "← Wstecz";
        navbtns.appendChild(prev);
      }
      if (i < lessons.length - 1) {
        const next = document.createElement("a");
        next.className = "btn primary";
        next.href = "#" + lessons[i + 1].id;
        next.textContent = "Dalej: " + lessons[i + 1].dataset.title + " →";
        next.addEventListener("click", () => {
          done.add(sec.id);
          saveDone();
          refreshProgress();
        });
        navbtns.appendChild(next);
      }
      foot.append(mark, navbtns);
      sec.appendChild(foot);
    });
  }

  function refreshProgress() {
    nav.querySelectorAll("a").forEach((a) => a.classList.toggle("done", done.has(a.dataset.id)));
    document.querySelectorAll(".mark-done").forEach((b) => {
      const d = done.has(b.dataset.id);
      b.classList.toggle("is-done", d);
      b.textContent = d ? "✓ Ukończona" : "Oznacz jako ukończoną";
    });
    const pct = Math.round((done.size / lessons.length) * 100);
    document.querySelector(".progress-bar span").style.width = pct + "%";
    document.querySelector(".progress-label").textContent =
      "Ukończono " + done.size + " z " + lessons.length + " lekcji (" + pct + "%)";
  }

  function show() {
    const id = location.hash.slice(1);
    const target = lessons.find((s) => s.id === id) || lessons[0];
    lessons.forEach((s) => s.classList.toggle("visible", s === target));
    nav.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.id === target.id));
    document.title = target.dataset.title + " · Rattle: mini kurs";
    window.scrollTo(0, 0);
  }

  // ---------- start ----------
  document.querySelectorAll(".exercise.pick").forEach(setupPick);
  document.querySelectorAll('script[type="text/x-code"]').forEach((s) => buildCode(s));
  document.querySelectorAll(".exercise.quiz").forEach(setupQuiz);
  document.querySelectorAll(".exercise.write").forEach(setupWrite);
  buildNav();
  buildFooters();
  refreshProgress();
  show();
  window.addEventListener("hashchange", show);
  document.querySelector(".menu-btn").addEventListener("click", () =>
    document.querySelector(".sidebar").classList.toggle("open")
  );
  const reset = document.querySelector(".reset-progress");
  if (reset)
    reset.addEventListener("click", () => {
      done.clear();
      saveDone();
      refreshProgress();
    });
})();
