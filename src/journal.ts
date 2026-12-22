// Journal de table : messages, narration du MJ, chuchotements, jets de dés (publics ou secrets).
import { emettre, evenements } from "./bus";
import { envoyerReseau } from "./net";
import { $, RESEAU, PARTIE, ecranCompact, echapper, estMJ, sauvegarder } from "./state";
import type { EntreeJournal } from "./types";

let seen = 0;
const identifiantUnique = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const heureMinute = (t: number) =>
  new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const estOuvert = () => !$("journal").hidden;

/** Ajoute une entrée hors ligne (en réseau, c'est le serveur qui tient le journal). */
export function ajouterEntreeLocale(e: Partial<EntreeJournal>) {
  PARTIE.journal.push(
    Object.assign(
      { id: identifiantUnique(), t: Date.now(), who: estMJ() ? "MJ" : "Joueur", text: "", kind: "msg" },
      e,
    ) as EntreeJournal,
  );
  if (PARTIE.journal.length > 300) PARTIE.journal.splice(0, PARTIE.journal.length - 300);
  sauvegarder();
  afficherJournal();
}

/** Appelé par le lanceur de dés : trace le jet dans le journal hors ligne. */
export function noterJet(text: string, total: number, cls: string, secret: boolean, v = "") {
  if (RESEAU.on) return; // le serveur s'en charge
  ajouterEntreeLocale({
    kind: "roll",
    text,
    total,
    cls,
    v,
    mj: secret,
    who: estMJ() ? "MJ" : NOM_MOTIF(),
  } as any);
}
const NOM_MOTIF = () => (PARTIE.persos[PARTIE.cur] && PARTIE.persos[PARTIE.cur].nom) || "Joueur";

function entreeHTML(e: any) {
  const who = `<span class="jw">${echapper(e.who || "")}</span>`;
  const tags =
    (e.mj ? `<span class="tag2">jet secret</span>` : "") +
    (e.to ? `<span class="tag2">${e.from === RESEAU.cid ? "chuchoté" : "à toi seul"}</span>` : "");
  const time = `<span class="jt">${heureMinute(e.t || Date.now())}</span>`;
  if (e.kind === "desc") return `<li class="je desc">${time}${echapper(e.text)}</li>`;
  if (e.kind === "sys")
    return `<li class="je sys">${time}${echapper(e.text)}${e.show ? ` <button class="jrrev" data-revoir="${echapper(e.id)}">Revoir</button>` : ""}</li>`;
  if (e.kind === "roll")
    return `<li class="je roll${e.mj ? " secret" : ""}">${time}${who}${tags} · ${echapper(e.text)} <b class="n ${echapper(e.cls || "")}">${echapper(e.total)}</b>${e.v && !/^\d/.test(e.v) && !String(e.text).startsWith(e.v) ? ` <span class="${echapper(e.cls || "")}">${echapper(e.v)}</span>` : ""}</li>`;
  return `<li class="je${e.to ? " whisper" : ""}">${time}${who}${tags} : ${echapper(e.text)}</li>`;
}

export function afficherJournal() {
  const list = $("jrList");
  const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 40;
  const entries = (PARTIE.journal || []).filter((e: any) => estMJ() || !e.mj);
  list.innerHTML = entries.length
    ? entries.map(entreeHTML).join("")
    : `<li class="je sys">Le journal est vide. Les messages, la narration du MJ et les jets de dés apparaîtront ici.</li>`;
  if (atBottom || !estOuvert()) list.scrollTop = list.scrollHeight;
  if (estOuvert()) seen = entries.length;
  const n = Math.max(0, entries.length - seen);
  $("jrCount").hidden = !n;
  $("jrCount").textContent = n > 99 ? "99+" : String(n);
  afficherDans();
}

function afficherDans() {
  const sel = $("jrTo");
  const cur = sel.value;
  let opts = `<option value="">À toute la table</option>`;
  if (RESEAU.on && RESEAU.role === "mj")
    opts += RESEAU.peers
      .filter((p: any) => p.role !== "mj" && p.cid)
      .map((p: any) => `<option value="${echapper(p.cid)}">Chuchoter à ${echapper(p.name)}</option>`)
      .join("");
  else if (RESEAU.on) opts += `<option value="mj">Chuchoter au MJ</option>`;
  sel.innerHTML = opts;
  sel.value = [...sel.options].some((o: any) => o.value === cur) ? cur : "";
  sel.hidden = !RESEAU.on;
}

export function ouvrirJournal(open = !estOuvert()) {
  $("journal").hidden = !open;
  $("jrBtn").setAttribute("aria-expanded", String(open));
  if (open) {
    seen = (PARTIE.journal || []).filter((e: any) => estMJ() || !e.mj).length;
    afficherJournal();
    $("jrList").scrollTop = $("jrList").scrollHeight;
    if (!ecranCompact()) $("jrText").focus(); // téléphone : pas de clavier qui surgit à l'ouverture
  }
}

function envoyer() {
  const text = $("jrText").value.trim();
  if (!text) return;
  const kind = estMJ() ? $("jrKind").value : "msg";
  if (RESEAU.on) envoyerReseau({ t: "chat", text, kind, to: $("jrTo").value || null });
  else ajouterEntreeLocale({ kind, text, who: estMJ() ? "MJ" : NOM_MOTIF() });
  $("jrText").value = "";
}

export function init_journal() {
  $("jrBtn").onclick = () => ouvrirJournal();
  $("jrClose").onclick = () => ouvrirJournal(false);
  $("jrForm").addEventListener("submit", (e: Event) => {
    e.preventDefault();
    envoyer();
  });
  $("jrText").addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      envoyer();
    }
  });
  evenements.afterApply.push(afficherJournal);
  evenements.modeChange.push(afficherJournal);
  seen = (PARTIE.journal || []).length;
  afficherJournal();
  emettre([]);
}
