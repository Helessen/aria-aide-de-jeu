// Serveur de partie « Aria – Table de jeu »
// Lance-le avec : npm start   (ou double-clic sur lancer-partie.bat)
// Les joueurs ouvrent http://<adresse-du-MJ>:3000 dans leur navigateur.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = +process.env.PORT || 3000;
const ROOT = __dirname;
const DIR = path.join(ROOT, "dist"); // la page construite (npm run build)
const SAVE = path.join(ROOT, "partie.json");

/* ---------- Données de la partie ---------- */
let data = {
  config: {},
  state: {
    persos: [],
    best: null,
    combat: null,
    carte: null,
    regles: null,
    campagne: [],
    journal: [],
    actions: [],
    achats: [],
    notes: [],
    docs: [],
    plateau: null,
  },
};
try {
  data = Object.assign(data, JSON.parse(fs.readFileSync(SAVE, "utf8")));
} catch (e) {
  /* première partie */
}
// code MJ : 8 caractères (un ancien code plus court est remplacé)
if (!data.config.mjCode || data.config.mjCode.length < 8)
  data.config.mjCode = crypto.randomBytes(4).toString("hex").toUpperCase();
/** « Partie par Internet » : lancé avec --internet (choix 2 de lancer-partie.bat). */
const INTERNET = process.argv.includes("--internet");
const st = data.state;
for (const k of ["persos", "campagne", "journal", "actions", "achats", "notes", "docs"])
  if (!Array.isArray(st[k])) st[k] = [];
const uid = () => Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
function addJournal(e) {
  st.journal.push(Object.assign({ id: uid(), t: Date.now() }, e));
  if (st.journal.length > 400) st.journal.splice(0, st.journal.length - 400);
}

/* ---------- Sauvegardes datées (dossier sauvegardes/) ---------- */
const BACKUPS = path.join(ROOT, "sauvegardes");
let lastBackupJson = "";
const stamp = () => {
  const d = new Date(),
    z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
};
function listBackups() {
  try {
    return fs
      .readdirSync(BACKUPS)
      .filter((f) => /^partie_.*\.json$/.test(f))
      .map((f) => ({ file: f, size: fs.statSync(path.join(BACKUPS, f)).size }))
      .sort((a, b) => (a.file < b.file ? 1 : -1));
  } catch (e) {
    return [];
  }
}
function backup(label) {
  try {
    fs.mkdirSync(BACKUPS, { recursive: true });
    const json = JSON.stringify(data, null, 1);
    const clean = String(label || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .slice(0, 40);
    const name = `partie_${stamp()}${clean ? "_" + clean : ""}.json`;
    fs.writeFileSync(path.join(BACKUPS, name), json);
    lastBackupJson = json;
    for (const f of listBackups().slice(60)) fs.unlinkSync(path.join(BACKUPS, f.file)); // on garde les 60 plus récentes
    return name;
  } catch (e) {
    console.error("Sauvegarde datée impossible :", e.message);
    return null;
  }
}
if (fs.existsSync(SAVE)) backup("debut-de-seance");
setInterval(
  () => {
    if (JSON.stringify(data, null, 1) !== lastBackupJson) backup("auto");
  },
  20 * 60 * 1000,
);

let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = SAVE + ".tmp";
    fs.writeFile(tmp, JSON.stringify(data, null, 1), (err) => {
      if (err) return console.error("Sauvegarde impossible :", err.message);
      fs.rename(tmp, SAVE, (e) => e && console.error("Sauvegarde impossible :", e.message));
    });
  }, 400);
}

/* ---------- Fichiers de la page ---------- */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
const BLOCKED = new Set(["partie.json", "partie.json.tmp", "server.js", "package.json", "package-lock.json"]);

const SONS = path.join(ROOT, "sons");
const AUDIO = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".webm": "audio/webm",
  ".flac": "audio/flac",
};
/** Envoie un fichier audio (avec les requêtes partielles, pour la lecture en boucle et le saut). */
function sendSound(req, res, name) {
  const file = path.normalize(path.join(SONS, name));
  const type = AUDIO[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(SONS + path.sep)) {
    res.writeHead(404);
    return res.end("Introuvable");
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404);
      return res.end("Introuvable");
    }
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
    if (m) {
      const start = m[1] ? +m[1] : 0,
        end = m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) {
        res.writeHead(416, { "Content-Range": `bytes */${st.size}` });
        return res.end();
      }
      res.writeHead(206, {
        "Content-Type": type,
        "Content-Range": `bytes ${start}-${end}/${st.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
      });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    fs.createReadStream(file).pipe(res);
  });
}
const server = http.createServer((req, res) => {
  // en-têtes de sécurité : pas d'intégration dans une autre page, pas de devinette de type de fichier
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/aria") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end('{"ok":true}');
  }
  // ambiance sonore : fichiers audio déposés par le MJ dans le dossier sons/
  if (url.pathname === "/api/sons") {
    let list = [];
    try {
      list = fs
        .readdirSync(SONS, { withFileTypes: true })
        .filter((d) => d.isFile() && AUDIO[path.extname(d.name).toLowerCase()])
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b, "fr"));
    } catch (e) {
      /* pas de dossier sons/ */
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache" });
    return res.end(JSON.stringify(list));
  }
  if (url.pathname.startsWith("/sons/"))
    return sendSound(req, res, decodeURIComponent(url.pathname.slice(6)));
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
  const file = path.normalize(path.join(DIR, rel));
  const ext = path.extname(file).toLowerCase();
  if (
    !file.startsWith(DIR + path.sep) ||
    BLOCKED.has(path.basename(file)) ||
    file.includes("node_modules") ||
    !MIME[ext] ||
    ext === ".json"
  ) {
    res.writeHead(404);
    return res.end("Introuvable");
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404);
      return res.end("Introuvable");
    }
    res.writeHead(200, { "Content-Type": MIME[ext], "Cache-Control": "no-cache" });
    res.end(buf);
  });
});

/* ---------- Ce que voit chaque rôle (vue-joueur.cjs) ---------- */
const { viewFor: vueDe, clone, estAccesLocal } = require("./vue-joueur.cjs");
const viewFor = (role, cid) => vueDe(st, role, cid);

/* ---------- Connexions ---------- */
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4 * 1024 * 1024 });
const clients = new Set();
const send = (ws, m) => {
  if (ws.readyState === 1) ws.send(JSON.stringify(m));
};
const peers = () => [...clients].map((c) => ({ name: c.name || "Anonyme", role: c.role, cid: c.cid }));

let bTimer = null;
function broadcastState() {
  clearTimeout(bTimer);
  bTimer = setTimeout(() => {
    const p = peers();
    for (const c of clients) send(c.ws, { t: "state", state: viewFor(c.role, c.cid), peers: p });
  }, 80);
}
const changed = () => {
  saveSoon();
  broadcastState();
};
/* ---------- Mot de passe de la table (joueurs) ---------- */
// Stocké haché (scrypt + sel) dans partie.json ; le MJ (sur ce PC ou avec le code MJ) n'en a pas besoin.
const hashPass = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString("hex");
function checkPass(pass) {
  const cfg = data.config;
  if (!cfg.passHash) return true;
  const h = Buffer.from(hashPass(pass, cfg.passSalt), "hex");
  const ref = Buffer.from(cfg.passHash, "hex");
  return h.length === ref.length && crypto.timingSafeEqual(h, ref);
}
const validPerso = (p) => p && typeof p === "object" && typeof p.id === "string" && p.id.length < 60;

/** Adresse du joueur (derrière un tunnel, l'adresse réelle est dans un en-tête). */
const ipDe = (req) => String(req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "?");
/** Essais de code MJ ratés par adresse : au 5e, cette adresse est bloquée 15 minutes. */
const echecsMJ = new Map();
wss.on("connection", (ws, req) => {
  // un autre site ouvert dans le navigateur ne peut pas se connecter à la partie à ta place
  const origine = req.headers.origin;
  if (origine) {
    let ok = false;
    try {
      ok = new URL(origine).host === req.headers.host;
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      console.log(`! Connexion refusée : page d'origine inconnue (${origine})`);
      return ws.close(1008, "origine");
    }
  }
  const q = new URL(req.url, "http://x").searchParams;
  const ip = ipDe(req);
  const essai = (q.get("mj") || "").toUpperCase();
  const bloc = echecsMJ.get(ip);
  if (essai && bloc && bloc.n >= 5 && Date.now() < bloc.jusqua) return ws.close(1008, "bloque");
  if (essai && essai !== data.config.mjCode) {
    const b = bloc && Date.now() < bloc.jusqua ? bloc : { n: 0, jusqua: 0 };
    b.n++;
    b.jusqua = Date.now() + 15 * 60 * 1000;
    echecsMJ.set(ip, b);
    console.log(`! Code MJ incorrect depuis ${ip} (${b.n}/5)`);
    if (b.n >= 5) return ws.close(1008, "bloque");
  }
  const cid = (q.get("cid") || "").slice(0, 60) || crypto.randomUUID();
  const role =
    estAccesLocal(req.socket.remoteAddress, req.headers) || (essai !== "" && essai === data.config.mjCode)
      ? "mj"
      : "joueur";
  const c = { ws, cid, role, name: (q.get("name") || "").slice(0, 40), fails: 0 };
  const accept = () => {
    clients.add(c);
    const empty = st.persos.length === 0 && !st.carte && !st.best;
    send(ws, {
      t: "hello",
      role,
      cid,
      empty,
      state: viewFor(role, cid),
      peers: peers(),
      pass: role === "mj" ? !!data.config.passHash : undefined,
    });
    broadcastState();
    console.log(`+ ${c.name || "Anonyme"} (${role}) connecté depuis ${req.socket.remoteAddress}`);
  };
  // un joueur doit d'abord donner le mot de passe de la table (s'il y en a un)
  let authed = role === "mj" || !data.config.passHash;
  if (authed) accept();
  else send(ws, { t: "auth" });

  ws.on("message", (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch (e) {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (!authed) {
      if (m.t !== "login") return;
      if (checkPass(m.pass)) {
        authed = true;
        accept();
      } else {
        c.fails++;
        console.log(`! Mot de passe refusé depuis ${req.socket.remoteAddress}`);
        // petite pause contre les essais en rafale ; au 5e échec, la connexion est fermée
        setTimeout(() => {
          send(ws, { t: "auth", err: "Mot de passe incorrect" });
          if (c.fails >= 5) ws.close();
        }, 800);
      }
      return;
    }
    switch (m.t) {
      case "setpass": {
        if (c.role !== "mj") return;
        const pass = String(m.pass || "");
        if (pass) {
          data.config.passSalt = crypto.randomBytes(16).toString("hex");
          data.config.passHash = hashPass(pass, data.config.passSalt);
        } else {
          delete data.config.passHash;
          delete data.config.passSalt;
        }
        saveSoon();
        for (const o of clients) if (o.role === "mj") send(o.ws, { t: "passInfo", on: !!pass });
        console.log(pass ? "Mot de passe de la table défini" : "Mot de passe de la table retiré");
        break;
      }
      case "name":
        c.name = String(m.name || "").slice(0, 40);
        broadcastState();
        break;
      case "init": // le MJ envoie sa partie locale quand le serveur est vide
        if (c.role !== "mj" || !(st.persos.length === 0 && !st.carte && !st.best)) return;
        for (const k of ["best", "combat", "carte", "regles", "campagne", "notes", "journal", "plateau"])
          if (m.state && m.state[k] !== undefined && m.state[k] !== null) st[k] = m.state[k];
        if (m.state && Array.isArray(m.state.persos)) st.persos = m.state.persos.filter(validPerso);
        changed();
        break;
      case "set":
        if (
          c.role !== "mj" ||
          !["best", "combat", "carte", "regles", "campagne", "docs", "plateau"].includes(m.key)
        )
          return;
        st[m.key] = m.value;
        changed();
        break;
      case "perso": {
        if (!validPerso(m.perso)) return;
        const i = st.persos.findIndex((p) => p.id === m.perso.id);
        if (c.role !== "mj") {
          if (i >= 0 && st.persos[i].owner !== cid) return; // pas sa fiche
          m.perso.owner = cid;
          // seul le MJ valide une fiche ; un joueur ne peut pas rouvrir une fiche validée
          const avant = i >= 0 ? st.persos[i].etat || "valide" : "creation";
          if (m.perso.etat === "valide" && avant !== "valide") m.perso.etat = "soumis";
          if (avant === "valide") m.perso.etat = "valide";
          if (m.perso.etat === "soumis" && avant !== "soumis")
            addJournal({
              kind: "sys",
              mj: true,
              text: `${c.name || "Un joueur"} soumet la fiche de ${m.perso.nom || "son personnage"} : à valider.`,
            });
        }
        if (c.role === "mj" && i >= 0 && st.persos[i].etat === "soumis" && m.perso.etat === "valide")
          addJournal({
            kind: "sys",
            text: `La fiche de ${m.perso.nom || "personnage"} est validée par le MJ.`,
          });
        if (i >= 0) st.persos[i] = m.perso;
        else st.persos.push(m.perso);
        changed();
        break;
      }
      case "persoDel": {
        const i = st.persos.findIndex((p) => p.id === m.id);
        if (i < 0 || (c.role !== "mj" && st.persos[i].owner !== cid)) return;
        st.persos.splice(i, 1);
        changed();
        break;
      }
      case "claim": {
        const p = st.persos.find((p) => p.id === m.id);
        if (!p || (p.owner && p.owner !== cid && c.role !== "mj")) return;
        p.owner = cid;
        changed();
        break;
      }
      case "roll": {
        // un lancer de dés : public (toute la table) ou secret (MJ seulement)
        const who = c.name || (c.role === "mj" ? "MJ" : "Un joueur");
        const secret = c.role === "mj" && !!m.secret;
        const e = {
          kind: "roll",
          who,
          from: cid,
          mj: secret,
          text: String(m.dmg || m.label || "").slice(0, 200),
          total: +m.total || 0,
          v: String(m.v || "").slice(0, 40),
          cls: String(m.cls || "").slice(0, 10),
        };
        addJournal(e);
        if (!secret)
          for (const o of clients)
            if (o !== c)
              send(o.ws, {
                t: "roll",
                who,
                label: String(m.label || "").slice(0, 120),
                total: e.total,
                v: e.v,
                cls: e.cls,
                dmg: String(m.dmg || "").slice(0, 160),
              });
        changed();
        break;
      }
      case "magie": {
        // carte de magie utilisée ou jetée : tracée dans le journal de la table
        const text = String(m.text || "")
          .trim()
          .slice(0, 400);
        if (!text) return;
        addJournal({ kind: "sys", who: c.name || (c.role === "mj" ? "MJ" : "Un joueur"), text });
        changed();
        break;
      }
      case "annonce": {
        // fin du combat : grand message chez toute la table
        if (c.role !== "mj") return;
        const an = {
          t: "annonce",
          issue: ["victoire", "defaite", "fuite"].includes(m.issue) ? m.issue : "victoire",
          titre: String(m.titre || "").slice(0, 60),
          texte: String(m.texte || "").slice(0, 600),
        };
        addJournal({ kind: "sys", who: "MJ", text: `${an.titre} — ${an.texte}` });
        for (const o of clients) if (o !== c) send(o.ws, an);
        changed();
        break;
      }
      case "chat": {
        const text = String(m.text || "")
          .trim()
          .slice(0, 2000);
        if (!text) return;
        const kind = m.kind === "desc" && c.role === "mj" ? "desc" : "msg";
        let to = m.to ? String(m.to).slice(0, 60) : null;
        if (to && c.role !== "mj") to = "mj"; // un joueur ne chuchote qu'au MJ
        if (to === "mj") {
          const mj = [...clients].find((o) => o.role === "mj");
          to = mj ? mj.cid : "mj";
        }
        addJournal({ kind, who: c.name || (c.role === "mj" ? "MJ" : "Un joueur"), from: cid, to, text });
        changed();
        break;
      }
      case "action": {
        // proposition d'un joueur pendant le combat, validée par le MJ
        if (!m.action || typeof m.action !== "object") return;
        const a = m.action;
        st.actions.push({
          id: uid(),
          cid,
          who: c.name || "Un joueur",
          kind: ["fin", "defense", "soin", "prot", "magie", "identifier"].includes(a.kind)
            ? a.kind
            : "attaque",
          def: String(a.def || "").slice(0, 60),
          how: ["parade", "esquive", "encaisser"].includes(a.how) ? a.how : "encaisser",
          ok: !!a.ok,
          from: String(a.from || "").slice(0, 60),
          target: String(a.target || "").slice(0, 60),
          dmg: Math.max(0, Math.min(999, +a.dmg || 0)),
          dmg2: Math.max(0, Math.min(999, +a.dmg2 || 0)),
          perce: Math.max(0, Math.min(20, Math.round(+a.perce || 0))),
          text: String(a.text || "").slice(0, 300),
        });
        changed();
        break;
      }
      case "achat": {
        // un joueur demande à acheter un objet du catalogue : le MJ valide, une demande à la fois
        const p = st.persos.find((q) => q.id === m.persoId);
        const n = String(m.n || "").slice(0, 80);
        if (!p || !n || (c.role !== "mj" && p.owner !== cid) || st.achats.length >= 50) return;
        st.achats.push({ id: uid(), cid, who: c.name || "Un joueur", persoId: p.id, n });
        changed();
        break;
      }
      case "achatFin": {
        // décision du MJ : prix (marchandé ou non) retiré de la bourse, objet ajouté à la fiche
        if (c.role !== "mj") return;
        const i = st.achats.findIndex((a) => a.id === m.id);
        if (i < 0) return;
        const a = st.achats.splice(i, 1)[0];
        const p = st.persos.find((q) => q.id === a.persoId);
        const prix = Math.max(0, Math.min(1e7, Math.round(+m.prix || 0)));
        const rep = { t: "achatRep", n: a.n, ok: false, texte: String(m.texte || "").slice(0, 60) };
        if (m.ok && p) {
          const valeurs = { co: 1000, or: 100, sc: 10, ro: 1 };
          const b = Object.assign({ co: 0, or: 0, sc: 0, ro: 0 }, p.bourse);
          let total = Object.keys(valeurs).reduce((t, k) => t + Math.max(0, +b[k] || 0) * valeurs[k], 0);
          if (total < prix) rep.err = "pas assez d'argent";
          else {
            total -= prix;
            p.bourse = {};
            for (const k of Object.keys(valeurs)) {
              p.bourse[k] = Math.floor(total / valeurs[k]);
              total -= p.bourse[k] * valeurs[k];
            }
            p.inv = Array.isArray(p.inv) ? p.inv : [];
            const it = p.inv.find((x) => x && x.n === a.n);
            if (it) it.q = (+it.q || 0) + 1;
            else p.inv.push({ n: a.n, q: 1, c: String(m.c || "Divers").slice(0, 40) });
            rep.ok = true;
            addJournal({
              kind: "sys",
              mj: true,
              text: `Achat validé : ${p.nom || "?"} — ${a.n} (${rep.texte})`,
            });
          }
        }
        for (const o of clients) if (o.cid === a.cid) send(o.ws, rep);
        changed();
        break;
      }
      case "pion": {
        // un joueur déplace le pion de son personnage
        const r = st.combat && (st.combat.list || []).find((x) => x.id === m.id);
        if (!r || !st.plateau) return;
        if (c.role !== "mj") {
          // son personnage, ou un de ses compagnons (golem, familier)
          const p = (r.src === "pj" || r.src === "comp") && st.persos.find((q) => q.id === r.ref);
          if (!p || p.owner !== cid) return;
        }
        const x = Math.round(+m.x),
          y = Math.round(+m.y);
        if (!(x >= 0 && y >= 0 && x < 200 && y < 200)) return;
        st.plateau.pos = st.plateau.pos || {};
        // déplacement limité (9 m = 6 cases, sprint 18 m = 12 cases sans action) : seulement à son tour
        if (c.role !== "mj" && st.plateau.cur && st.plateau.limite !== false) {
          const cb = st.combat,
            cur = (cb.list || [])[cb.turn];
          // un compagnon bouge pendant le tour de son maître
          const sonTour =
            cur && (cur.id === m.id || (r.src === "comp" && cur.src === "pj" && cur.ref === r.ref));
          if (!sonTour) return;
          const old = st.plateau.pos[m.id];
          const d = old ? Math.abs(x - old.x) + Math.abs(y - old.y) : 0; // diagonale = 2 cases
          const mvCur = r.mv && r.mv.round === cb.round ? r.mv : null;
          const used = mvCur ? +mvCur.used || 0 : 0;
          const max = r.attRound === cb.round ? 6 : 12;
          if (used + d > max) return;
          // case du début du tour, pour « Annuler le déplacement »
          const depart = (mvCur && mvCur.depart) || old;
          r.mv = {
            round: cb.round,
            used: used + d,
            ...(depart ? { depart: { x: depart.x, y: depart.y } } : {}),
          };
          if (used + d > 6) r.sprintRound = cb.round;
        }
        st.plateau.pos[m.id] = { x, y };
        changed();
        break;
      }
      case "ping": {
        // montrer un endroit à la table : relayé aux autres, jamais enregistré (un par seconde au plus)
        const now = Date.now();
        if (now - (c.lastPing || 0) < 900) return;
        c.lastPing = now;
        const p = m.ping || {};
        const ou = String(p.ou || "");
        if (!/^(plateau|carte|plan:[\w-]{1,60})$/.test(ou)) return;
        const x = +p.x,
          y = +p.y;
        if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5) return;
        const coul =
          c.role === "mj" ? "#d9a92f" : /^#[0-9a-f]{3,8}$/i.test(String(p.coul || "")) ? p.coul : "#3b6fb6";
        const nom = c.role === "mj" ? "MJ" : String(p.nom || c.name || "Un joueur").slice(0, 40);
        for (const o of clients) if (o !== c) send(o.ws, { t: "ping", ping: { ou, x, y, nom, coul } });
        break;
      }
      case "pionAnnule": {
        // annuler son déplacement : pendant son tour, tant que le personnage n'a pas agi
        const cb = st.combat;
        const r = cb && (cb.list || []).find((x) => x.id === m.id);
        if (!r || !st.plateau || !r.mv || r.mv.round !== cb.round || !r.mv.depart) return;
        if (c.role !== "mj") {
          const p = (r.src === "pj" || r.src === "comp") && st.persos.find((q) => q.id === r.ref);
          if (!p || p.owner !== cid) return;
          const cur = (cb.list || [])[cb.turn];
          if (!cur || !(cur.id === r.id || (r.src === "comp" && cur.src === "pj" && cur.ref === r.ref)))
            return;
        }
        const aAgi =
          r.attRound === cb.round ||
          r.esqRound === cb.round ||
          st.actions.some((a) => a.from === r.id && a.kind !== "defense");
        if (aAgi) return;
        st.plateau.pos = st.plateau.pos || {};
        st.plateau.pos[r.id] = { x: r.mv.depart.x, y: r.mv.depart.y };
        r.mv = { round: cb.round, used: 0, depart: r.mv.depart };
        if (r.sprintRound === cb.round) delete r.sprintRound;
        changed();
        break;
      }
      case "resolve": {
        if (c.role !== "mj") return;
        const i = st.actions.findIndex((a) => a.id === m.id);
        if (i < 0) return;
        const a = st.actions.splice(i, 1)[0];
        if (a.kind !== "defense")
          addJournal({ kind: "sys", who: "MJ", text: `${m.ok ? "Validé" : "Refusé"} : ${a.text}` });
        changed();
        break;
      }
      case "show": {
        if (c.role !== "mj") return;
        const kind = ["plan", "creature", "doc"].includes(m.kind) ? m.kind : "place";
        const show = {
          t: "show",
          kind,
          id: String(m.id || "").slice(0, 60),
          label: String(m.label || "").slice(0, 80),
        };
        if (kind === "creature" || kind === "doc") {
          const img = String(m.img || "");
          if (/^data:image\/(jpeg|png|webp);base64,/.test(img) && img.length < 1200000) show.img = img;
          show.desc = String(m.desc || "").slice(0, 6000);
          show.type = String(m.type || "").slice(0, 40);
        }
        addJournal({
          kind: "sys",
          who: "MJ",
          text: `Le MJ montre ${show.kind === "plan" ? "le plan de " : ""}${show.label}`,
          // créature ou document : les joueurs peuvent le revoir depuis le journal
          show: kind === "creature" || kind === "doc" ? show : undefined,
        });
        for (const o of clients) if (o !== c) send(o.ws, show);
        changed();
        break;
      }
      case "sound": {
        // le MJ diffuse l'ambiance : chaque joueur joue le même fichier depuis le serveur
        if (c.role !== "mj") return;
        const snd = {
          t: "sound",
          action: ["play", "stop", "fx", "vol"].includes(m.action) ? m.action : "stop",
          file: String(m.file || "").slice(0, 200),
          vol: Math.max(0, Math.min(1, +m.vol || 0)),
        };
        for (const o of clients) if (o !== c) send(o.ws, snd);
        break;
      }
      case "ask": {
        // le MJ demande un jet à un joueur : transmis au(x) client(s) du propriétaire de la fiche
        if (c.role !== "mj") return;
        const p = st.persos.find((x) => x.id === m.pid);
        if (!p) return;
        const ask = {
          t: "ask",
          pid: p.id,
          comp: String(m.comp || "").slice(0, 60),
          mod: Math.max(-100, Math.min(100, +m.mod || 0)),
          label: String(m.label || "").slice(0, 80),
        };
        let n = 0;
        for (const o of clients) if (o.cid && o.cid === p.owner) (send(o.ws, ask), n++);
        if (!n) send(c.ws, { t: "toast", text: `${p.nom || "Ce joueur"} n'est pas connecté` });
        else
          addJournal({
            kind: "sys",
            text: `Le MJ demande un jet de ${ask.label} à ${p.nom || "un personnage"}.`,
          });
        changed();
        break;
      }
      case "note": {
        const n = m.note;
        if (!n || typeof n !== "object" || typeof n.id !== "string") return;
        const i = st.notes.findIndex((x) => x.id === n.id);
        const old = i >= 0 ? st.notes[i] : null;
        if (old && old.owner !== cid && old.portee !== "groupe") return; // note privée de quelqu'un d'autre
        const mine = !old || old.owner === cid;
        const note = {
          id: n.id.slice(0, 60),
          owner: old ? old.owner : cid,
          auteur: old ? old.auteur : c.name || (c.role === "mj" ? "MJ" : "Joueur"),
          portee: mine ? (n.portee === "groupe" ? "groupe" : "prive") : old.portee,
          titre: String(n.titre || "").slice(0, 200),
          texte: String(n.texte || "").slice(0, 20000),
          maj: Date.now(),
        };
        if (i >= 0) st.notes[i] = note;
        else st.notes.push(note);
        changed();
        break;
      }
      case "noteDel": {
        const i = st.notes.findIndex((x) => x.id === m.id);
        if (i < 0) return;
        const n = st.notes[i];
        if (n.owner !== cid && !(c.role === "mj" && n.portee === "groupe")) return;
        st.notes.splice(i, 1);
        changed();
        break;
      }
      case "exportPartie":
        // téléchargement par le MJ : l'état de la partie, sans la configuration (mot de passe, code MJ)
        if (c.role !== "mj") return;
        send(ws, { t: "exportPartie", state: st });
        break;
      case "backups":
        if (c.role !== "mj") return;
        send(ws, { t: "backups", list: listBackups() });
        break;
      case "backup": {
        if (c.role !== "mj") return;
        const name = backup(m.label || "manuelle");
        send(ws, { t: "backups", list: listBackups(), done: name });
        break;
      }
      case "restore": {
        if (c.role !== "mj") return;
        const f = path.basename(String(m.file || ""));
        if (!/^partie_.*\.json$/.test(f)) return;
        try {
          const loaded = JSON.parse(fs.readFileSync(path.join(BACKUPS, f), "utf8"));
          backup("avant-restauration");
          const ns = loaded.state || {};
          for (const k of Object.keys(st)) delete st[k];
          Object.assign(st, { persos: [], best: null, combat: null, carte: null, regles: null }, ns);
          for (const k of ["persos", "campagne", "journal", "actions", "achats", "notes"])
            if (!Array.isArray(st[k])) st[k] = [];
          addJournal({ kind: "sys", who: "MJ", text: `Sauvegarde restaurée : ${f}` });
          send(ws, { t: "backups", list: listBackups(), restored: f });
          changed();
        } catch (e) {
          send(ws, { t: "backups", list: listBackups(), error: "Restauration impossible : " + e.message });
        }
        break;
      }
    }
  });
  ws.on("close", () => {
    clients.delete(c);
    broadcastState();
    console.log(`- ${c.name || "Anonyme"} déconnecté`);
  });
});

server.listen(PORT, () => {
  // cartes réseau virtuelles (VirtualBox, VMware, Hyper-V, WSL, Docker…) : inaccessibles aux autres PC
  const VIRTUEL = /virtual|vbox|vmware|vmnet|hyper-v|vethernet|host-only|wsl|docker|loopback|bluetooth/i;
  const ips = Object.entries(os.networkInterfaces())
    .filter(([nom]) => !VIRTUEL.test(nom))
    .flatMap(([, l]) => l || [])
    // 169.254 : pas d'adresse attribuée ; 192.168.56 : réseau privé hôte de VirtualBox (nom de carte souvent générique)
    .filter((i) => i.family === "IPv4" && !i.internal && !/^(169\.254|192\.168\.56)\./.test(i.address))
    .map((i) => i.address);
  // aucune carte « réelle » trouvée : on affiche tout plutôt que rien
  if (!ips.length)
    Object.values(os.networkInterfaces())
      .flat()
      .forEach((i) => i && i.family === "IPv4" && !i.internal && ips.push(i.address));
  console.log("\n  Aria – Table de jeu : partie lancée !\n");
  console.log(`  Toi (MJ), sur ce PC :      http://localhost:${PORT}`);
  ips.forEach((ip) => console.log(`  Joueurs, même réseau :    http://${ip}:${PORT}`));
  console.log(`  Code MJ (pour être MJ depuis un autre appareil) : ${data.config.mjCode}`);
  console.log(`     → ajoute ?mj=${data.config.mjCode} à l'adresse\n`);
  console.log("  Partie enregistrée dans partie.json. Ctrl+C pour arrêter.\n");
  if (INTERNET) ouvrirTunnel();
});
/* ---------- Partie par Internet : tunnel Cloudflare ---------- */
// Ton PC reste le serveur ; cloudflared lui donne une adresse https publique et temporaire.
// Une table ouverte sur Internet a toujours un mot de passe : s'il n'y en a pas, on en crée un.
function ouvrirTunnel() {
  if (!data.config.passHash) {
    const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const pass = Array.from(crypto.randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join("");
    data.config.passSalt = crypto.randomBytes(16).toString("hex");
    data.config.passHash = hashPass(pass, data.config.passSalt);
    saveSoon();
    console.log(`  Mot de passe de la table créé : ${pass}`);
    console.log("     (à donner aux joueurs ; tu peux le changer dans les Outils MJ)\n");
  }
  console.log("  Ouverture de l'accès Internet…");
  const { spawn } = require("child_process");
  let cf;
  try {
    cf = spawn("cloudflared", ["tunnel", "--no-autoupdate", "--url", `http://localhost:${PORT}`], {
      windowsHide: true,
    });
  } catch (e) {
    return sansCloudflared();
  }
  cf.on("error", sansCloudflared);
  let trouve = false;
  const lire = (buf) => {
    const m = !trouve && /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(buf));
    if (!m) return;
    trouve = true;
    console.log("\n  ==============================================================");
    console.log(`   Lien à envoyer aux joueurs : ${m[0]}`);
    console.log("  ==============================================================");
    console.log("   Toi, reste sur http://localhost:" + PORT + " (c'est ce qui te rend MJ).");
    console.log("   Le lien change à chaque lancement et s'arrête avec cette fenêtre.\n");
    if (process.platform === "win32") {
      try {
        const clip = spawn("clip");
        clip.stdin.end(m[0]);
        console.log("   (lien copié dans le presse-papiers)\n");
      } catch (e) {
        /* pas de presse-papiers */
      }
    }
  };
  cf.stdout.on("data", lire);
  cf.stderr.on("data", lire);
  cf.on(
    "exit",
    (code) =>
      !trouve && code !== null && console.log(`! L'accès Internet n'a pas pu s'ouvrir (code ${code}).`),
  );
  const stop = () => {
    try {
      cf.kill();
    } catch (e) {
      /* déjà arrêté */
    }
  };
  process.on("exit", stop);
  process.on("SIGINT", () => (stop(), process.exit(0)));
}
function sansCloudflared() {
  console.log("\n! L'outil cloudflared n'est pas installé.");
  console.log("  Installe-le une seule fois dans un terminal :  winget install --id Cloudflare.cloudflared");
  console.log("  puis relance lancer-partie.bat et choisis « 2 ».\n");
}
