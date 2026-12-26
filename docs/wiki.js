// Blades of Wrath item codex: loads items.json (exported from the game) and renders searchable,
// filterable unique and set item cards. State lives in the URL hash so links can be shared,
// e.g. #tab=sets&class=warlock  or  #tab=uniques&q=pit%20of%20hellfire
"use strict";

const ROMAN = ["", "I", "II", "III", "IV", "V"];
// what each class gets out of items without class skills
const CLASS_ROLES = {
  paladin: ["melee", "caster"], amazon: ["ranged"], sorceress: ["caster"], viking: ["melee"],
  spartan: ["melee"], warlock: ["caster"], necromancer: ["caster"], ninja: ["melee", "ranged"],
};
const CASTER_WORDS = ["faster cast rate", "spell damage", "skill damage", "to mana", "mana after each kill", "mana per second"];
const ATTACK_WORDS = ["enhanced damage", "attack speed", "attack rating", "critical hit", "life stolen", "mana stolen",
  "physical damage", "target defense", "adds ", "life after each kill"];
const RANGED_BASES = ["bow", "gun", "javelin", "quiver"];
const SLOT_NAMES = { weapon: "Weapon", helm: "Helm", armor: "Body Armor", shield: "Shield / Off-hand", quiver: "Quiver", gloves: "Gloves",
  boots: "Boots", belt: "Belt", ring: "Ring", amulet: "Amulet" };

let DATA = null;
const state = { tab: "uniques", q: "", cls: "", slot: "", diff: "", sort: "lvl", general: true };
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- roles
function rolesOf(mods, btype) {
  const text = mods.join(" ").toLowerCase();
  const roles = new Set();
  if (CASTER_WORDS.some((w) => text.includes(w))) roles.add("caster");
  // "skill damage" and "spell damage" mention damage too: count attack words outside them
  // (and damage reduction and thorns are defences)
  const attackText = text.replace(/(spell|skill) damage|damage taken reduced|attacker takes damage/g, "");
  if (ATTACK_WORDS.some((w) => attackText.includes(w))) {
    if (RANGED_BASES.includes(btype)) roles.add("ranged");
    else if (["bow", "gun", "javelin", "sword", "mace", "axe", "dagger", "spear", "claw", "staff", "wand", "orb"].includes(btype)) roles.add("melee");
    else { roles.add("melee"); roles.add("ranged"); }
  }
  return roles;
}

function suitsClass(item, cls, mods, btype) {
  if (item.classes.length) return item.classes.includes(cls);
  if (!state.general) return false;
  const roles = rolesOf(mods, btype);
  if (roles.size === 0) return true;          // pure survival items suit everyone
  return CLASS_ROLES[cls].some((r) => roles.has(r));
}

// ---------------------------------------------------------------- search
function terms() {
  return state.q.toLowerCase().split(/\s+/).filter(Boolean);
}
function haystack(parts) {
  return parts.join(" \u0001 ").toLowerCase();
}
function matches(hay, ts) {
  return ts.every((t) => hay.includes(t));
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function hl(s) {
  let out = esc(s);
  const ts = terms().filter((t) => t.length > 1);
  if (!ts.length) return out;
  const re = new RegExp("(" + ts.map((t) => esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
  return out.replace(re, "<mark>$1</mark>");
}

// ---------------------------------------------------------------- render pieces
function classBadges(classes) {
  if (!classes.length) return '<span class="badge any">Any class</span>';
  if (classes.length === Object.keys(DATA.classes).length) return '<span class="badge any">Random class</span>';
  return classes.map((c) => {
    const k = DATA.classes[c];
    return `<span class="badge" style="color:${k.color};border-color:${k.color}66">${esc(k.name)}</span>`;
  }).join("");
}
function modList(mods) {
  return "<ul class=\"mods\">" + mods.map((m) => {
    const skill = /to .* Skills|to All Skills|\(.* Only\)/.test(m);
    return `<li${skill ? ' class="skill"' : ""}>${hl(m)}</li>`;
  }).join("") + "</ul>";
}
function whereBlock(where) {
  const rows = where.filter((w) => !state.diff || w.diff === state.diff).map((w) =>
    `<div><span class="d ${w.diff}">${w.diff}</span><span>${w.anywhere ? "Anywhere, from the first zone"
      : `Act ${ROMAN[w.act]} · ${hl(w.zone)} <span title="monster level">(mlvl ${w.mlvl})</span>`}</span></div>`);
  return `<div class="where"><div style="margin-bottom:3px">First drops in:</div>${rows.join("")}</div>`;
}

function uniqueCard(u) {
  return `<article class="card unique" id="${u.id}">
    <a class="anchor" href="#tab=uniques&item=${u.id}" title="Link to this item">#</a>
    <div class="card-head">
      <div class="icon"><img src="${u.icon}" alt="" loading="lazy" width="64" height="64"></div>
      <div>
        <h3 class="name">${hl(u.name)}</h3>
        <div class="base">${hl(u.base)} · ${SLOT_NAMES[u.slot]}</div>
        <div class="req">Drop level <b>${u.lvl}</b> · Requires level <b>${u.req}</b></div>
        <div class="badges">${classBadges(u.classes)}</div>
      </div>
    </div>
    ${modList(u.mods)}
    ${whereBlock(u.where)}
  </article>`;
}

function setCard(s, hitPieces) {
  const pieces = s.pieces.map((p) => `
    <div class="piece${hitPieces && hitPieces.has(p.name) ? " hit" : ""}">
      <div class="card-head">
        <div class="icon"><img src="${p.icon}" alt="" loading="lazy" width="52" height="52"></div>
        <div><h4 class="name">${hl(p.name)}</h4><div class="base">${hl(p.base)} · ${SLOT_NAMES[p.slot]}</div></div>
      </div>
      ${modList(p.mods)}
    </div>`).join("");
  const bonus = s.bonus.map((b) => `<div><h4>${b.pieces} pieces worn</h4><ul>${b.mods.map((m) => `<li>${hl(m)}</li>`).join("")}</ul></div>`).join("");
  return `<article class="card set" id="${s.id}">
    <a class="anchor" href="#tab=sets&item=${s.id}" title="Link to this set">#</a>
    <div class="set-head">
      <div>
        <h3 class="name">${hl(s.name)}</h3>
        <div class="req">${s.pieces.length} pieces · Drop level <b>${s.lvl}</b> · Requires level <b>${s.req}</b></div>
        <div class="badges">${classBadges(s.classes)}</div>
      </div>
      ${whereBlock(s.where)}
    </div>
    <div class="set-pieces">${pieces}</div>
    <div class="bonuses">${bonus}</div>
  </article>`;
}

// ---------------------------------------------------------------- filtering
function sortItems(arr) {
  const by = state.sort;
  arr.sort((a, b) => by === "name" ? a.name.localeCompare(b.name)
    : by === "lvl-desc" ? b.lvl - a.lvl || a.name.localeCompare(b.name)
    : a.lvl - b.lvl || a.name.localeCompare(b.name));
  return arr;
}
function dropsIn(item) {
  return !state.diff || item.where.some((w) => w.diff === state.diff);
}
function classText(classes) {
  return classes.map((c) => DATA.classes[c].name).join(" ");
}

function renderUniques() {
  const ts = terms();
  const out = sortItems(DATA.uniques.filter((u) => {
    if (state.slot && u.slot !== state.slot) return false;
    if (!dropsIn(u)) return false;
    if (state.cls && !suitsClass(u, state.cls, u.mods, u.btype)) return false;
    if (!ts.length) return true;
    return matches(haystack([u.name, u.base, SLOT_NAMES[u.slot], ...u.mods, ...u.where.map((w) => w.zone), classText(u.classes)]), ts);
  }));
  $("list").className = "grid";
  if (!out.length) {
    $("list").innerHTML = '<p class="empty">No unique items match.</p>';
  } else if (state.cls) {
    // items made for the class first, then the general ones that suit it
    const name = DATA.classes[state.cls].name;
    const own = out.filter((u) => u.classes.includes(state.cls));
    const gen = out.filter((u) => !u.classes.includes(state.cls));
    let html = `<h2 class="section">Made for the ${esc(name)} <span>${own.length}</span></h2>` +
      (own.length ? own.map(uniqueCard).join("") : '<p class="empty">None match.</p>');
    if (gen.length) html += `<h2 class="section">General items that suit a ${esc(name)} <span>${gen.length}</span></h2>` + gen.map(uniqueCard).join("");
    $("list").innerHTML = html;
  } else {
    $("list").innerHTML = out.map(uniqueCard).join("");
  }
  $("count").textContent = `${out.length} of ${DATA.uniques.length} unique items`;
}

function renderSets() {
  const ts = terms();
  const out = [];
  const sorted = sortItems(DATA.sets.slice());
  if (state.cls) sorted.sort((a, b) => (b.classes.includes(state.cls) ? 1 : 0) - (a.classes.includes(state.cls) ? 1 : 0));
  for (const s of sorted) {
    if (!dropsIn(s)) continue;
    if (state.cls) {
      const allMods = s.pieces.flatMap((p) => p.mods).concat(s.bonus.flatMap((b) => b.mods));
      if (!suitsClass(s, state.cls, allMods, "")) continue;
    }
    if (state.slot && !s.pieces.some((p) => p.slot === state.slot)) continue;
    let hits = null;
    if (ts.length) {
      const setHay = haystack([s.name, ...s.bonus.flatMap((b) => b.mods), ...s.where.map((w) => w.zone), classText(s.classes)]);
      hits = new Set(s.pieces.filter((p) => matches(haystack([setHay, p.name, p.base, SLOT_NAMES[p.slot], ...p.mods]), ts)).map((p) => p.name));
      if (!hits.size) continue;
      if (matches(setHay, ts)) hits = null;   // the search names the set itself: don't single out pieces
    }
    out.push(setCard(s, hits));
  }
  $("list").className = "grid sets";
  $("list").innerHTML = out.length ? out.join("") : '<p class="empty">No set items match.</p>';
  $("count").textContent = `${out.length} of ${DATA.sets.length} sets`;
}

function render() {
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === state.tab));
  const guide = state.tab === "guide";
  $("guide").hidden = !guide;
  $("controls").hidden = guide;
  $("list").hidden = guide;
  if (guide) $("list").innerHTML = "";   // don't rely on the stylesheet alone to hide the cards
  $("general-wrap").style.visibility = state.cls ? "visible" : "hidden";
  document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.cls === state.cls));
  if (state.tab === "uniques") renderUniques();
  else if (state.tab === "sets") renderSets();
}

// ---------------------------------------------------------------- URL state
function writeHash() {
  const p = new URLSearchParams();
  p.set("tab", state.tab);
  if (state.q) p.set("q", state.q);
  if (state.cls) p.set("class", state.cls);
  if (state.slot) p.set("slot", state.slot);
  if (state.diff) p.set("diff", state.diff);
  if (state.sort !== "lvl") p.set("sort", state.sort);
  if (!state.general) p.set("general", "0");
  history.replaceState(null, "", "#" + p.toString());
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  state.tab = ["uniques", "sets", "guide"].includes(p.get("tab")) ? p.get("tab") : "uniques";
  state.q = p.get("q") || "";
  state.cls = DATA.classes[p.get("class")] ? p.get("class") : "";
  state.slot = p.get("slot") || "";
  state.diff = p.get("diff") || "";
  state.sort = p.get("sort") || "lvl";
  state.general = p.get("general") !== "0";
  const item = p.get("item");
  if (item) {
    const u = DATA.uniques.find((x) => x.id === item);
    const s = DATA.sets.find((x) => x.id === item);
    if (u || s) { state.q = (u || s).name; state.cls = ""; state.slot = ""; state.diff = ""; }
  }
  $("q").value = state.q;
  $("slot").value = state.slot;
  $("diff").value = state.diff;
  $("sort").value = state.sort;
  $("general").checked = state.general;
}

// ---------------------------------------------------------------- boot
function wire() {
  const chips = [`<button class="chip" data-cls="">All classes</button>`].concat(
    Object.entries(DATA.classes).map(([id, c]) =>
      `<button class="chip" data-cls="${id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</button>`));
  $("class-chips").innerHTML = chips.join("");
  $("class-chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    state.cls = b.dataset.cls;
    writeHash(); render();
  });
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; writeHash(); render(); }));
  let t = 0;
  $("q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = $("q").value.trim(); writeHash(); render(); }, 120); });
  for (const [id, key] of [["slot", "slot"], ["diff", "diff"], ["sort", "sort"]]) {
    $(id).addEventListener("change", () => { state[key] = $(id).value; writeHash(); render(); });
  }
  $("general").addEventListener("change", () => { state.general = $("general").checked; writeHash(); render(); });
  window.addEventListener("hashchange", () => { readHash(); render(); });
}

fetch("items.json?v=8c4252a5-202612261445").then((r) => r.json()).then((d) => {
  DATA = d;
  $("gen").textContent = d.generated;
  wire();
  readHash();
  render();
}).catch((e) => {
  $("list").innerHTML = `<p class="empty">Couldn't load the item data (${esc(e.message)}).</p>`;
});
