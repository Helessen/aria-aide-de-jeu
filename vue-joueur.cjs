// Ce que voit chaque rôle : le MJ voit tout ; un joueur ne reçoit jamais les secrets du MJ.
// Fonction pure (état complet → vue filtrée), utilisée par server.cjs et vérifiée par tests/vue-joueur.test.ts.
const clone = (o) => JSON.parse(JSON.stringify(o));
function etatOf(pv, max) {
  if (!max) return "—";
  if (pv <= 0) return "Hors de combat";
  return pv * 3 <= max ? "Grièvement blessé" : pv < max ? "Blessé" : "Indemne";
}
function viewFor(st, role, cid) {
  const v = clone(st);
  const seeEntry = (e) =>
    (!e.mj || role === "mj") && (!e.to || role === "mj" || e.to === cid || e.from === cid);
  v.journal = v.journal.filter(seeEntry).slice(-200);
  v.notes = v.notes.filter((n) => n.portee === "groupe" || n.owner === cid);
  if (role === "mj") return v;
  v.actions = v.actions.filter((a) => a.cid === cid);
  v.achats = (v.achats || []).filter((a) => a.cid === cid);
  delete v.docs; // documents préparés par le MJ : montrés un par un
  v.campagne = v.campagne.filter((q) => q.visible).map((q) => Object.assign({}, q, { pnj: [] }));
  // Joueurs : les secrets ne quittent jamais le PC du MJ
  if (v.carte) {
    const notes = v.carte.notes || {};
    for (const id of Object.keys(notes)) {
      const n = notes[id] || {};
      notes[id] = { region: n.region, pop: n.pop, secret: !!n.secret };
    }
    v.carte.custom = (v.carte.custom || []).filter((p) => !(notes[p.id] && notes[p.id].secret));
    const pm = v.carte.planMarks || {};
    for (const k of Object.keys(pm)) pm[k] = (pm[k] || []).filter((m) => !m.secret);
  }
  if (Array.isArray(v.best))
    v.best = v.best
      // créatures cachées par défaut : seules celles que le MJ a révélées au groupe
      .filter((b) => b.revele)
      .map((b) => ({
        id: b.id,
        nom: b.nom,
        kind: b.kind,
        desc: b.desc,
        lieu: b.lieu,
        img: b.img,
        taille: b.taille,
        boss: b.boss,
        connue: b.connue,
        revele: true,
      }));
  if (v.combat && Array.isArray(v.combat.list)) {
    const best = st.best || [];
    const curId = (v.combat.list[v.combat.turn] || {}).id;
    v.combat.list = v.combat.list
      .map((r) => {
        if (r.cache) return null; // embuscade : caché jusqu'à ce que le MJ le révèle
        if (
          r.src === "pj" ||
          r.src === "comp" ||
          (r.src === "libre" && r.ally) ||
          (r.src === "pnj" && r.camp === "allie")
        )
          return r;
        // une créature non révélée reste visible en combat (on l'affronte) ; l'embuscade passe par « cache »
        const b = best.find((x) => x.id === r.ref);
        return {
          id: r.id,
          src: r.src,
          ref: r.ref,
          nom: r.nom || (b && b.nom) || "?",
          // PNJ : camp et rôle ne sont pas secrets (un figurant neutre reste neutre chez les joueurs)
          ...(r.src === "pnj" ? { camp: r.camp, role: r.role } : {}),
          init: r.init,
          etat: r.etat,
          etats: r.etats,
          fui: r.fui,
          // créature connue des joueurs : ses vrais PV sont visibles
          ...(b && b.connue ? { pv: r.pv, pvMax: r.pvMax } : {}),
          etatSrv: etatOf(+r.pv || 0, +r.pvMax || 0),
        };
      })
      .filter(Boolean);
    // l'index du tour suit la liste filtrée (−1 : c'est au tour d'un participant caché)
    v.combat.turn = v.combat.list.findIndex((r) => r.id === curId);
  }
  // plateau : seuls les pions des participants visibles
  if (v.plateau && v.plateau.pos) {
    const ids = new Set(((v.combat && v.combat.list) || []).map((r) => r.id));
    for (const k of Object.keys(v.plateau.pos)) if (!ids.has(k)) delete v.plateau.pos[k];
  }
  return v;
}

/**
 * Connexion venue vraiment de ce PC (donc du MJ) ?
 * Une adresse locale ne suffit pas : un tunnel (Cloudflare, ngrok…) ou un proxy relaie les joueurs
 * d'Internet depuis ce PC. On refuse donc toute connexion qui porte des en-têtes de relais
 * ou qui ne vise pas « localhost ».
 */
const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
const RELAIS = [
  "x-forwarded-for",
  "x-forwarded-host",
  "x-real-ip",
  "forwarded",
  "cf-connecting-ip",
  "cf-ray",
  "via",
];
function estAccesLocal(adresse, headers = {}) {
  if (!LOOPBACK.includes(adresse)) return false;
  if (RELAIS.some((h) => headers[h] != null)) return false;
  const hote = String(headers.host || "")
    .replace(/:\d+$/, "")
    .replace(/^\[|\]$/g, "")
    .toLowerCase();
  return ["localhost", "127.0.0.1", "::1"].includes(hote);
}

module.exports = { viewFor, etatOf, clone, estAccesLocal };
