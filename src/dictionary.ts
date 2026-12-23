import type { Course } from "./game";
import { firstTerms } from "./terms-first";
import { middleTerms } from "./terms-middle";
import { laterTerms } from "./terms-later";
import { escape, ib, icon } from "./ui";

export type Term = {
  name: string;
  aliases?: string[];
  searchOnly?: string[];
  lesson: number;
  definition: string;
  example: string;
};

export const terms = [...firstTerms, ...middleTerms, ...laterTerms].sort(
  (a, b) => a.name.localeCompare(b.name, "en", { numeric: true }),
);
const normalize = (word: string) =>
  word
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("’", "'")
    .replaceAll("−", "-");
const names = new Map<string, Term>();
for (const term of terms) {
  for (const alias of [term.name, ...(term.aliases ?? [])])
    names.set(normalize(alias), term);
}
// Match entire words and prefer a phrase such as “forward voltage” to either word alone.
const pattern = [...names.keys()]
  .sort((a, b) => b.length - a.length)
  .map((word) =>
    word
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replaceAll("'", "['’]")
      .replaceAll("-", "[-−]")
      .replaceAll("μ", "[μµ]"),
  )
  .join("|");
const words = new RegExp(
  `(^|[^\\p{L}\\p{N}])(${pattern})(?![\\p{L}\\p{N}])`,
  "giu",
);

export function* matches(text: string, lesson: number) {
  for (const m of text.matchAll(words)) {
    const label = m[2],
      start = m.index! + m[1].length;
    const before = text.slice(0, start),
      after = text.slice(start + label.length);
    // Distinguish numeric units from board coordinates and meter settings.
    if (/^(A|F|V|mA)$/i.test(label) && !/\d\s*$/.test(before)) continue;
    if (/^[+0-9]/.test(label) && /[\d.]$/.test(before)) continue;
    // Leave verbs plain so a later noun can still be the first linked occurrence.
    if (/^plugs?$/i.test(label) && /^ (?:in(?:to)?|amber)\b/i.test(after))
      continue;
    if (
      /^leads?$/i.test(label) &&
      /^ (?:toward|the current|back|into)\b/i.test(after)
    )
      continue;
    if (
      /^switch(?:es)?$/i.test(label) &&
      /^ (?:(?:back |it |itself |the signal )?(?:on|off)|between|a coil)\b/i.test(
        after,
      )
    )
      continue;
    const key =
      lesson === 19 && /^floating$/i.test(label)
        ? "floating strip"
        : normalize(label);
    const term = names.get(key)!;
    yield { term, label, start };
  }
}

// Work only on prose. Leave answer buttons, charts and drawings in charge of their own taps.
export function linkTerms(note: HTMLElement, lesson: number) {
  const seen = new Set<Term>();
  for (const block of note.querySelectorAll(":scope > p, .feedback")) {
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walk.nextNode()) nodes.push(walk.currentNode as Text);
    for (const node of nodes) {
      const parent = node.parentElement!;
      if (parent.closest("strong,svg,button,a,.feedback > div")) continue;
      let offset = 0;
      const fragments = document.createDocumentFragment();
      for (const { term, label, start } of matches(node.data, lesson)) {
        if (seen.has(term) && parent.tagName !== "B") continue;
        const button = document.createElement("button");
        button.className = "term";
        button.dataset.act = "define:" + terms.indexOf(term);
        button.setAttribute("aria-haspopup", "dialog");
        button.textContent = label;
        fragments.append(node.data.slice(offset, start), button);
        offset = start + label.length;
        seen.add(term);
      }
      if (offset) node.replaceWith(fragments, node.data.slice(offset));
    }
  }
}

const searchAliases = new Map<string, Term>();
for (const t of terms)
  for (const alias of t.searchOnly ?? [])
    searchAliases.set(normalize(alias), t);

export function findTerms(query: string, scope: string, course: Course) {
  const q = normalize(query.trim());
  const results = terms.filter((t) => {
    if (
      scope === "mine"
        ? !course.completed.includes(t.lesson) && t.lesson !== course.lesson
        : scope !== "all" && t.lesson !== Number(scope)
    )
      return false;
    return [t.name, ...(t.aliases ?? []), ...(t.searchOnly ?? [])].some((n) =>
      normalize(n).includes(q),
    );
  });
  const exact = names.get(q) ?? searchAliases.get(q);
  if (exact && results.includes(exact))
    return [exact, ...results.filter((t) => t !== exact)];
  return results;
}

export function dictionary(
  dialog: HTMLDialogElement,
  course: Course,
  titles: string[],
  initial?: Term,
) {
  dialog.classList.remove("settings");
  dialog.setAttribute("aria-labelledby", "wordTitle");
  dialog.addEventListener(
    "close",
    () => dialog.removeAttribute("aria-labelledby"),
    { once: true },
  );
  dialog.innerHTML = `<section id="dictionary">
    <div class="wordTop"><span>${icon("BookA")} Little Fixes</span>${ib("close", "Close dictionary", "X")}</div>
    <h2 id="wordTitle" tabindex="-1"></h2>
    <div id="definition"></div>
    <div id="browse">
      <div class="lookup">
        <label>${icon("Search")}<input type="search" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Search terms or symbols" aria-label="Search dictionary"></label>
        <select aria-label="Filter by lesson">
          <option value="all">All lessons</option><option value="mine">My lessons</option>
          ${titles.map((title, i) => `<option value="${i + 1}">${i + 1} · ${escape(title)}</option>`).join("")}
        </select>
      </div>
      <div class="wordCount" role="status"></div>
      <div class="wordList"></div>
    </div>
  </section>`;
  const heading = dialog.querySelector("h2")!,
    browse = dialog.querySelector<HTMLElement>("#browse")!,
    definition = dialog.querySelector<HTMLElement>("#definition")!,
    search = dialog.querySelector("input")!,
    filter = dialog.querySelector("select")!,
    list = dialog.querySelector<HTMLElement>(".wordList")!,
    count = dialog.querySelector<HTMLElement>(".wordCount")!;
  function render() {
    const results = findTerms(search.value, filter.value, course);
    count.textContent =
      results.length +
      (results.length === 1 ? " term" : " terms") +
      (filter.value === "mine" ? " · Current and completed lessons" : "");
    list.innerHTML =
      results
        .map(
          (t) =>
            `<button data-word="${terms.indexOf(t)}"><b>${escape(t.name)}</b><small>Lesson ${t.lesson}</small>${icon("ChevronRight")}</button>`,
        )
        .join("") ||
      "<p>No matching terms. Try another word or choose All lessons.</p>";
    list.scrollTop = 0;
  }
  function show(term?: Term, from?: HTMLElement) {
    browse.hidden = !!term;
    definition.hidden = !term;
    heading.textContent = term?.name ?? "Dictionary";
    if (term) {
      definition.innerHTML = `<div class="wordSource">Lesson ${term.lesson} · ${escape(titles[term.lesson - 1])}</div>
      <p>${escape(term.definition)}</p>
      <div class="wordExample"><b>${icon("Lightbulb")} Example</b><p>${escape(term.example)}</p></div>
      <button class="wordBack">${icon(from ? "ArrowLeft" : "BookA")}${from ? "Back to results" : "Browse dictionary"}</button>`;
      definition.querySelector("button")!.onclick = () => show(undefined, from);
    } else if (!from) render();
    dialog.scrollTop = 0;
    if (from && !term) from.focus({ preventScroll: true });
    else heading.focus({ preventScroll: true });
  }
  search.oninput = filter.onchange = render;
  list.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>(
      "[data-word]",
    );
    if (button) show(terms[Number(button.dataset.word)], button);
  };
  const dismiss = (e: MouseEvent) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  };
  dialog.addEventListener("click", dismiss);
  dialog.addEventListener(
    "close",
    () => dialog.removeEventListener("click", dismiss),
    { once: true },
  );
  if (!dialog.open) dialog.showModal();
  show(initial);
}
