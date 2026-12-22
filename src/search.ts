// Petite recherche avec suggestions : on tape « h » et les noms commençant par h viennent en premier
// (puis ceux dont un mot commence par h, puis ceux qui le contiennent). Sans accents ni majuscules.
import { echapper } from "./state";

export interface ElementRecherche {
  n: string;
  sub?: string;
}
const normaliser = (s: string) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export function searchHTML(id: string, value: string, placeholder: string, attrs = "") {
  return `<span class="sbox"><input id="${id}" value="${echapper(value)}" placeholder="${echapper(placeholder)}" autocomplete="off" role="combobox" aria-autocomplete="list" ${attrs}><ul class="sugg" role="listbox" hidden></ul></span>`;
}

export function correspond(items: ElementRecherche[], q: string, max = 12) {
  const k = normaliser(q);
  if (!k) return items.slice(0, max);
  const score = (it: ElementRecherche) => {
    const n = normaliser(it.n);
    if (n.startsWith(k)) return 0;
    if (n.split(/[\s'(/-]+/).some((w) => w.startsWith(k))) return 1;
    return n.includes(k) ? 2 : 9;
  };
  return items
    .map((it) => [score(it), it] as [number, ElementRecherche])
    .filter(([s]) => s < 9)
    .sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n, "fr"))
    .slice(0, max)
    .map(([, it]) => it);
}

/**
 * Relie un champ de recherche. onPick reçoit le nom choisi.
 * strict : à la sortie du champ, une saisie qui ne correspond à aucun nom est effacée (onInvalid).
 */
export function brancherRecherche(
  input: HTMLInputElement,
  items: ElementRecherche[],
  onPick: (n: string) => void,
  opts: { strict?: boolean; onInvalid?: (v: string) => void } = {},
) {
  if (!input) return;
  const ul = input.parentElement!.querySelector(".sugg") as HTMLUListElement;
  let list: ElementRecherche[] = [],
    act = -1;
  const close = () => {
    ul.hidden = true;
    input.dataset.open = "";
    act = -1;
  };
  const draw = () => {
    list = correspond(items, input.value);
    ul.innerHTML = list
      .map(
        (it, i) =>
          `<li role="option" data-i="${i}" class="${i === act ? "on" : ""}"><b>${echapper(it.n)}</b>${it.sub ? `<small>${echapper(it.sub)}</small>` : ""}</li>`,
      )
      .join("");
    ul.hidden = !list.length;
    input.dataset.open = list.length ? "1" : "";
  };
  const pick = (it: ElementRecherche) => {
    input.value = it.n;
    close();
    onPick(it.n);
  };
  // la liste s'ouvre quand on tape (ou avec la flèche du bas), pas au simple focus
  input.addEventListener("focus", () => {
    act = -1;
    if (input.value.trim()) draw();
  });
  input.addEventListener("input", () => {
    act = 0;
    draw();
  });
  input.addEventListener("keydown", (e) => {
    if (ul.hidden && e.key === "ArrowDown") {
      e.preventDefault();
      act = 0;
      draw();
      return;
    }
    if (ul.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      act = (act + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
      draw();
    } else if (e.key === "Enter" && act >= 0 && list[act]) {
      e.preventDefault();
      e.stopImmediatePropagation();
      pick(list[act]);
    } else if (e.key === "Escape") close();
  });
  ul.addEventListener("mousedown", (e) => {
    const li = (e.target as HTMLElement).closest("li");
    if (!li) return;
    e.preventDefault();
    pick(list[+li.dataset.i!]);
  });
  input.addEventListener("blur", () => {
    setTimeout(close, 120);
    if (!opts.strict) return;
    const v = input.value.trim();
    if (!v) return onPick("");
    const exact = items.find((it) => normaliser(it.n) === normaliser(v));
    if (exact) {
      if (exact.n !== v) input.value = exact.n;
      onPick(exact.n);
    } else {
      input.value = "";
      onPick("");
      opts.onInvalid && opts.onInvalid(v);
    }
  });
}
