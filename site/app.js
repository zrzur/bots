const $ = (q, at = document) => at.querySelector(q), $$ = (q, at = document) => [...at.querySelectorAll(q)];

for (const button of $$(".copy")) button.addEventListener("click", async () => {
  const text = $("pre", button.parentElement).textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Select it"; }
  setTimeout(() => (button.textContent = "Copy"), 1600);
});

// --- the bots: search and groups
const find = $("#find");
if (find) {
  let group = "all";
  const show = () => {
    const words = find.value.trim().toLowerCase();
    let any = false;
    for (const a of $$(".bots a")) { a.hidden = !((group === "all" || a.dataset.group === group) && a.dataset.words.includes(words)); any ||= !a.hidden; }
    $(".none").hidden = any;
  };
  find.addEventListener("input", show);
  for (const b of $$(".find button")) b.addEventListener("click", () => { group = b.dataset.group; $$(".find button").forEach((x) => x.setAttribute("aria-pressed", x === b)); show(); });
}

// Now and then one of the signs hops, while the list is in view
const signs = $$(".bots img");
if (signs.length && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let seen = false;
  new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe($(".bots"));
  signs.forEach((i) => i.addEventListener("animationend", () => i.classList.toggle("hop", false)));
  setInterval(() => { if (seen && !document.hidden) signs[Math.floor(Math.random() * signs.length)].classList.add("hop"); }, 1400);
}

// --- a name for the new bot
const name = $("#name");
if (name) {
  const show = () => {
    const title = name.value.replace(/[\\"`$\n]/g, "").trim() || "Hello Bot";
    let id = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+|-+$/g, "").replace(/-bot$/, "").slice(0, 24) || "hello";
    if (id.length < 2) id = "hello";
    const made = $("#made"), lines = [`npm run new ${id} "${title}"`, `# put the token of your bot into bots/${id}/.env`, `npm run deploy ${id}`, `npm start ${id}`];
    made.replaceChildren(...lines.flatMap((l, n) => { const e = document.createElement("span"); if (l[0] === "#") e.className = "c"; e.textContent = l; return n ? ["\n", e] : [e]; }));
  };
  name.addEventListener("input", show); show();
}

// --- the trial in the first picture
const tabs = $$(".tabs button");
const open = (tab) => { tabs.forEach((t) => { const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute("aria-controls")).hidden = !on; }); };
tabs.forEach((t, n) => { t.addEventListener("click", () => open(t)); t.addEventListener("keydown", (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { const next = tabs[(n + step + tabs.length) % tabs.length]; open(next); next.focus(); } }); });

const poll = $("#poll");
if (poll) {
  const votes = [5, 2, 4]; let mine = -1;
  const draw = () => {
    const all = votes.reduce((a, b) => a + b, 0) + (mine >= 0 ? 1 : 0);
    $$(".opt", poll).forEach((o, n) => { const count = votes[n] + (mine === n ? 1 : 0), part = count / all; $$("b", o).forEach((b, k) => b.classList.toggle("on", k < Math.round(part * 8))); $(".bar span", o).textContent = `${Math.round(part * 100)} % · ${count}`; });
    $(".voters", poll).textContent = `Voters: ${all} · one answer`;
    $$(".say button", poll).forEach((b, n) => { b.classList.toggle("mine", mine === n); b.setAttribute("aria-pressed", mine === n); });
  };
  $$(".say button", poll).forEach((b, n) => b.addEventListener("click", () => { mine = mine === n ? -1 : n; draw(); })); draw();
}

const xo = $("#xo");
if (xo) {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], fields = $$(".xo button", xo), line = $(".turn", xo);
  let board, over;
  const won = (b, who) => LINES.some((l) => l.every((k) => b[k] === who)), free = () => board.flatMap((v, k) => (v ? [] : [k]));
  const draw = (text) => { fields.forEach((f, k) => { f.replaceChildren(); if (board[k]) { const i = new Image(32, 32); i.src = `signs/${board[k] === "x" ? "cross" : "ring"}.png`; i.alt = board[k] === "x" ? "X" : "O"; i.className = "px"; f.append(i); } f.disabled = over || !!board[k]; f.setAttribute("aria-label", `Field ${k + 1}${board[k] ? `: ${board[k]}` : ""}`); }); line.textContent = text; $(".again", xo).hidden = !over; };
  const start = () => { board = Array(9).fill(""); over = false; draw("It is your turn."); };
  const could = (who) => free().find((k) => { const b = [...board]; b[k] = who; return won(b, who); });
  fields.forEach((f, k) => f.addEventListener("click", () => {
    if (over || board[k]) return;
    board[k] = "x";
    if (won(board, "x")) { over = true; return draw("You win. Well played."); }
    if (!free().length) { over = true; return draw("Nobody wins."); }
    const open = free(), best = could("o") ?? could("x") ?? (Math.random() < 0.7 && !board[4] ? 4 : open[Math.floor(Math.random() * open.length)]);
    board[best] = "o"; over = won(board, "o");
    draw(over ? "Arcade wins. Again?" : "It is your turn.");
  }));
  $(".again", xo).addEventListener("click", start); start();
}
