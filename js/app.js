/* ===== shared helpers ===== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const API = "https://content-mind-wr6i.onrender.com";   // your FastAPI backend
const GOOGLE_CLIENT_ID = "803061688802-jdcj641ape4torjgmtlh8bd0foqpc4hq.apps.googleusercontent.com";           // paste your Google OAuth Web client ID here (it is public, not a secret)

// Demo storage in the browser. Your backend database will replace this later.
const DB = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
const users = () => DB.get("cm_users") || [];
const current = () => { const e = DB.get("cm_session"); return (e && users().find(u => u.email === e)) || null; };
const saveUser = u => DB.set("cm_users", users().filter(x => x.email !== u.email).concat(u));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = v => Number(v || 0).toLocaleString("en-IN");
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const trim = (s, n) => s.length > n ? s.slice(0, n - 1) + "…" : s;
const dayName = d => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(d).getDay()];
const when = ts => new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];
const CITIES = ["Mumbai","Delhi NCR","Bengaluru","Hyderabad","Chennai","Kolkata","Pune","Ahmedabad","Jaipur","Lucknow"];
const ROLES = ["Content creator","Vlogger","YouTuber","Instagram influencer","Blogger","Podcaster","Photographer or videographer","Social media manager","Digital marketer","Brand or business owner"];
const AGES = ["13-17","18-24","25-34","35-44","45-54","55+"];

const PLATS = [
  ["facebook", "Facebook", "Page name or ID"],
  ["instagram", "Instagram", "Business username"],
  ["youtube", "YouTube", "Channel @handle or ID"]
];
const unitOf = k => k === "youtube" ? "subscribers" : "followers";
// Simplified logos. Swap in the official brand assets before you publish.
const LOGOS = {
  facebook: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877f2"/><path fill="#fff" d="M22.5 32V21.6h3.5l.6-4.1h-4.1v-2.6c0-1.2.4-2 2.1-2h2.2V9.2c-.4 0-1.7-.2-3.2-.2-3.2 0-5.3 1.9-5.3 5.4v3.1h-3.6v4.1h3.6V32h4.2z"/></svg>',
  instagram: '<svg viewBox="0 0 40 40"><defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".45" stop-color="#d62976"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#ig)"/><rect x="10" y="10" width="20" height="20" rx="6" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="20" cy="20" r="4.8" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="26.2" cy="13.8" r="1.4" fill="#fff"/></svg>',
  youtube: '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#f00"/><path fill="#fff" d="M16 13.5v13l11-6.5z"/></svg>'
};
const soc = (u, k) => { const v = u.socials && u.socials[k]; return v ? (typeof v === "string" ? { handle: v, name: v, mode: "demo", posts: [], followers: null } : v) : null; };

// Age in years and months from a date of birth. Returns null if invalid.
function calcAge(v) {
  const d = new Date(v), n = new Date();
  if (isNaN(d) || d > n) return null;
  let y = n.getFullYear() - d.getFullYear();
  let m = n.getMonth() - d.getMonth();
  if (n.getDate() < d.getDate()) m--;
  if (m < 0) { y--; m += 12; }
  return { years: y, months: m };
}
const ageText = a => a.years + (a.years === 1 ? " year" : " years") + ", " + a.months + (a.months === 1 ? " month" : " months");
function wireEyes() {
  $$("[data-eye]").forEach(b => b.onclick = () => {
    const i = $("#" + b.dataset.eye);
    i.type = i.type === "password" ? "text" : "password";
    b.textContent = i.type === "password" ? "Show" : "Hide";
  });
}
function toast(t) {
  const e = document.createElement("div");
  e.className = "toast"; e.textContent = t; document.body.append(e);
  setTimeout(() => e.remove(), 2800);
}

/* Activity log (what the user sees in Memory) and the same event sent to the agent's Hindsight memory */
function track(u, kind, text, detail, send = true) {
  u.activity = u.activity || [];
  u.activity.unshift({ ts: Date.now(), kind, text, detail: detail || "" });
  u.activity = u.activity.slice(0, 300);
  saveUser(u);
  if (send) fetch(API + "/api/event", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: u.username || u.email, kind, text: text + (detail ? " - " + detail : "") }) }).catch(() => {});
}
// Follower snapshots, so we can calculate growth pace over time
function snap(u, k) {
  const s = u.socials[k]; if (!s || s.followers == null) return;
  u.snaps = u.snaps || {};
  const a = u.snaps[k] = u.snaps[k] || [];
  if (!a.length || Date.now() - a[a.length - 1][0] > 6 * 36e5) a.push([Date.now(), s.followers]);
  if (a.length > 60) a.shift();
}

/* Demo data, used when no API key is set or the backend is off. Always labelled "Demo" in the UI. */
const TITLES = ["How I plan a week of content", "3 mistakes beginners make", "My honest review after 30 days", "Behind the scenes of a shoot", "Answering your top questions", "A day in my life as a creator", "Free tools I use every day", "What I would do differently"];
function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function demoStats(h, p) {
  const r = rng(p + h), followers = Math.round(2000 + r() * 58000), base = followers * (0.05 + r() * 0.1);
  const posts = Array.from({ length: 20 }, (_, i) => {
    const views = Math.round(base * (0.4 + r() * 1.8) * (i % 5 === 0 ? 1.6 : 1)), likes = Math.round(views * (0.02 + r() * 0.05)), comments = Math.round(likes * (0.04 + r() * 0.1));
    return { id: p + i, title: TITLES[Math.floor(r() * TITLES.length)], date: new Date(Date.now() - i * 1.5 * 864e5 - r() * 864e5).toISOString(), views, likes, comments, secs: r() < .5 ? Math.round(15 + r() * 45) : Math.round(240 + r() * 600), url: "", platform: p };
  });
  return { name: h, followers, posts, mode: "demo" };
}

/* Connect pop-up: asks for the ID and calls the backend. API keys live ONLY in backend/.env, never here. */
function openConnect(key, u, done) {
  const p = PLATS.find(x => x[0] === key), ov = document.createElement("div");
  ov.className = "ov";
  ov.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="Connect ${p[1]}">
    <div class="dh">${LOGOS[key]}<h3>Connect ${p[1]}</h3></div>
    <p class="sub" style="margin:10px 0 0">We read public stats only and never post for you.</p>
    <label for="cid">${p[2]}</label><input class="in" id="cid" autocomplete="off">
    <div class="err" id="cerr"></div>
    <button class="btn" id="cgo">Connect</button><button class="btn alt" id="ccl">Cancel</button></div>`;
  document.body.append(ov);
  const id = ov.querySelector("#cid"), err = ov.querySelector("#cerr"), go = ov.querySelector("#cgo");
  const close = () => ov.remove();
  id.focus();
  ov.querySelector("#ccl").onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  id.onkeydown = e => { if (e.key === "Enter") go.click(); if (e.key === "Escape") close(); };
  go.onclick = async () => {
    const h = id.value.trim();
    if (!h) { err.textContent = "Enter your ID or handle."; return; }
    go.disabled = true; go.textContent = "Connecting…"; err.textContent = "";
    let info;
    try {
      const r = await fetch(API + "/api/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: key, handle: h }) });
      const d = await r.json();
      if (!r.ok) { err.textContent = d.error || "Could not connect."; go.disabled = false; go.textContent = "Connect"; return; }
            if (d.mode !== "live") { err.textContent = "The backend has no key for " + p[1] + " yet, so it can only return demo data."; go.disabled = false; go.textContent = "Connect"; return; }
      info = d;
    } catch (e) { err.textContent = "Cannot reach the backend at " + API + ". Start it and add this site to CORS_ORIGINS."; go.disabled = false; go.textContent = "Connect"; return; }
    u.socials = u.socials || {};
    u.socials[key] = { handle: h, name: info.name, followers: info.followers, posts: info.posts || [], mode: info.mode, fetched: Date.now() };
    snap(u, key); saveUser(u);
    track(u, "connect", "Connected " + p[1] + " (" + (info.mode === "live" ? "live" : "demo") + "): " + info.name);
    close(); toast(p[1] + (info.mode === "live" ? " connected" : " connected (demo data)"));
    if (done) done();
  };
}

/* Real Google sign-in (Google Identity Services). Needs GOOGLE_CLIENT_ID above. */
function googleInit(onUser) {
  const t = setInterval(() => {
    if (!window.google || !google.accounts) return;
    clearInterval(t);
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: r => {
        try {
          const b64 = r.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
          onUser(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))));
        } catch (e) { toast("Google sign-in failed. Try again."); }
      }
    });
    $$(".gslot").forEach(el => google.accounts.id.renderButton(el, { theme: "filled_black", size: "large", width: 360, text: "continue_with" }));
  }, 200);
}

/* ===== AUTH PAGE ===== */
function initAuth() {
  if (current()) { location.href = "dashboard.html"; return; }
  wireEyes();

  let draft = {}, me = null, verified = false, google = false, a = 0, b = 0, moves = 0, keys = 0;
  const t0 = Date.now();
  addEventListener("pointermove", () => moves++);
  addEventListener("keydown", () => keys++);
  addEventListener("touchstart", () => moves += 5);

  const view = id => ["login", "forgot", "signup"].forEach(v => $("#v-" + v).hidden = v !== id);
  const step = n => {
    [1, 2, 3].forEach(i => $("#st" + i).hidden = i !== n);
    $("#sn").textContent = n;
    $("#sl").textContent = ["Details", "Address", "Connections"][n - 1];
    $("#pbar").style.width = (n / 3 * 100) + "%";
    scrollTo(0, 0);
  };
  const opts = (arr, ph) => `<option value="">${ph}</option>` + arr.map(v => `<option>${v}</option>`).join("");

  $("#s-state").innerHTML = opts(STATES, "Select state");
  $("#s-city").innerHTML = opts(CITIES, "Select city") + "<option>Other city</option>";
  $("#s-role").innerHTML = opts(ROLES, "Select your role") + "<option>Other</option>";
  $("#targets").innerHTML = AGES.map(x => `<button type="button" class="chip" data-a="${x}">${x}</button>`).join("");
  $("#s-dob").max = new Date().toISOString().slice(0, 10);

  step(1);
  if (location.hash === "#signup") view("signup"); else view("login");

  /* navigation */
  $("#to-forgot").onclick = () => view("forgot");
  $("#back").onclick = () => view("login");
  $("#to-signup").onclick = () => { google = false; $("#pwbox").hidden = false; $("#s-em").readOnly = false; step(1); view("signup"); };
  $("#to-login").onclick = () => view("login");
  $$("[data-back]").forEach(x => x.onclick = () => step(+x.dataset.back));

  /* sign in */
  $("#l-go").onclick = () => {
    const id = $("#l-id").value.trim().toLowerCase(), pw = $("#l-pw").value;
    if (!id || !pw) return $("#l-err").textContent = "Enter your email or username and password.";
    const u = users().find(x => (x.email.toLowerCase() === id || x.username.toLowerCase() === id) && x.pw === pw);
    if (!u) return $("#l-err").textContent = "That email, username or password is not right.";
    DB.set("cm_session", u.email);
    track(u, "login", "Signed in");
    location.href = "dashboard.html";
  };

  /* Google sign-in */
  const onGoogle = p => {
    const em = (p.email || "").toLowerCase(), ex = users().find(x => x.email === em);
    if (ex) { DB.set("cm_session", ex.email); track(ex, "login", "Signed in with Google"); location.href = "dashboard.html"; return; }
    google = true;
    $("#s-name").value = p.name || "";
    $("#s-em").value = em; $("#s-em").readOnly = true;
    $("#s-user").value = em.split("@")[0].replace(/[^a-z0-9_.]/gi, "").slice(0, 20);
    $("#pwbox").hidden = true; step(1); view("signup");
  };
  const demoG = () => {
    google = true; toast("Demo mode: add your Google client ID in js/app.js for real sign-in");
    $("#s-name").value = "Google User"; $("#s-em").value = "you@gmail.com"; $("#pwbox").hidden = true; step(1); view("signup");
  };
  if (GOOGLE_CLIENT_ID) {
    [$("#google"), $("#g2")].forEach(btn => { const d = document.createElement("div"); d.className = "gslot"; btn.after(d); btn.hidden = true; });
    googleInit(onGoogle);
  } else { $("#google").onclick = demoG; $("#g2").onclick = demoG; }

  /* forgot password */
  $("#f-go").onclick = () => {
    const e = $("#f-em").value.trim();
    $("#f-ok").textContent = "";
    if (!/^\S+@\S+\.\S+$/.test(e)) return $("#f-err").textContent = "Enter a valid email address.";
    $("#f-err").textContent = "";
    $("#f-ok").textContent = "If that email has an account, a reset link is on its way. (Demo: connect your email service here.)";
  };

  /* STEP 1 helpers */
  $("#s-mob").oninput = e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10); };
  $("#s-pw").oninput = e => {
    const v = e.target.value; let s = 0;
    if (v.length >= 8) s++; if (/[A-Z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    const m = $("#meter");
    m.style.width = s * 25 + "%";
    m.style.background = ["#ff7a6e", "#ff7a6e", "#f5b942", "#9be15d", "#34d399"][s];
    $("#mtxt").textContent = ["Too short", "Weak", "Fair", "Good", "Strong"][s];
  };
  $("#s-dob").onchange = e => {
    const ag = calcAge(e.target.value);
    $("#age").textContent = ag ? "Your age: " + ageText(ag) : "Enter a valid date of birth that is not in the future.";
  };
  $("#targets").onclick = e => { if (e.target.dataset.a) e.target.classList.toggle("on"); };

  /* human check: scan + behaviour signals + easy question with a 20-second timer */
  let timer = null;
  const stopTimer = () => { clearInterval(timer); timer = null; };
  const setBox = s => {
    const x = $("#box");
    x.className = "box" + (s === "ok" ? " ok" : s === "spin" ? " spin" : "");
    x.textContent = s === "ok" ? "✓" : "";
    x.setAttribute("aria-checked", s === "ok");
  };
  const newQ = note => {
    stopTimer();
    a = 1 + Math.floor(Math.random() * 5);
    b = 1 + Math.floor(Math.random() * 5);
    let left = 20;
    const draw = () => { $("#q").textContent = (note ? note + " " : "") + "What is " + a + " + " + b + "?  (" + left + "s left)"; };
    draw();
    timer = setInterval(() => {
      left--;
      if (left <= 0) { $("#qa").value = ""; newQ("Time's up. New question:"); return; }
      draw();
    }, 1000);
  };
  const pass = () => { stopTimer(); verified = true; setBox("ok"); $("#bt").textContent = "You're verified"; $("#ch").classList.remove("on"); };
  const runCheck = () => {
    if (verified) return;
    setBox("spin"); $("#bot").classList.add("scanning"); $("#bt").textContent = "Scanning…";
    setTimeout(() => {
      $("#bot").classList.remove("scanning");
      const secs = (Date.now() - t0) / 1000; let sc = 0;
      if (moves > 3) sc++; if (keys > 0 || moves > 20) sc++; if (secs > 4) sc++;
      if (!$("#s-hp").value && sc >= 1) pass();
      else { setBox(""); $("#bt").textContent = "Quick question to confirm"; $("#qa").value = ""; newQ(""); $("#ch").classList.add("on"); }
    }, 1500);
  };
  $("#box").onclick = runCheck;
  $("#box").onkeydown = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); runCheck(); } };
  $("#qgo").onclick = () => {
    if (+$("#qa").value === a + b && !$("#s-hp").value) pass();
    else { $("#qa").value = ""; newQ("Not quite. Try again:"); }
  };
  $("#qa").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("#qgo").click(); } };

  /* STEP 1 submit: full details */
  $("#n1").onclick = () => {
    const g = id => $("#" + id).value.trim(), E = m => { $("#e1").textContent = m; };
    const pw = $("#s-pw").value, dob = g("s-dob"), ag = dob ? calcAge(dob) : null;
    const tg = $$("#targets .on").map(c => c.dataset.a);
    if (g("s-name").length < 2) return E("Enter your full name.");
    if (!/^[a-z0-9_.]{3,20}$/i.test(g("s-user"))) return E("Username must be 3-20 letters, numbers, dots or underscores.");
    if (!/^\d{10}$/.test(g("s-mob"))) return E("Mobile number must be exactly 10 digits.");
    if (!/^\S+@\S+\.\S+$/.test(g("s-em"))) return E("Enter a valid email address.");
    if (users().some(u => u.email === g("s-em").toLowerCase() || u.username.toLowerCase() === g("s-user").toLowerCase())) return E("That email or username is already registered.");
    if (!google) {
      if (pw.length < 8 || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) return E("Password needs 8+ characters, a number and a symbol.");
      if (pw !== $("#s-pw2").value) return E("The two passwords don't match.");
    }
    if (!ag) return E("Enter a valid date of birth.");
    if (ag.years < 18) return E("You must be 18 or older to create an account.");
    if (!g("s-role")) return E("Choose the role that fits you best.");
    if (!tg.length) return E("Pick at least one audience age group.");
    if (!verified) return E("Tick the human check before submitting.");
    if (!$("#terms").checked) return E("Accept the terms to continue.");
    $("#e1").textContent = "";
    draft = {
      name: g("s-name"), username: g("s-user"), mobile: g("s-mob"), email: g("s-em").toLowerCase(),
      pw: google ? "" : pw, google, dob, age: ag.years, ageMonths: ag.months, role: g("s-role"), targets: tg
    };
    step(2);
  };

  /* STEP 2: address */
  $("#s-pin").oninput = e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); };
  $("#s-city").onchange = e => { $("#city2box").hidden = e.target.value !== "Other city"; };
  $("#n2").onclick = () => {
    const g = id => $("#" + id).value.trim(), E = m => { $("#e2").textContent = m; };
    if (g("s-addr").length < 5) return E("Enter your street address.");
    if (!g("s-state")) return E("Choose your state or union territory.");
    if (!g("s-city")) return E("Choose your nearest metro city, or Other city.");
    const city = g("s-city") === "Other city" ? g("s-city2") : g("s-city");
    if (!city) return E("Enter your city or town.");
    if (!/^\d{6}$/.test(g("s-pin"))) return E("PIN code must be exactly 6 digits.");
    $("#e2").textContent = "";
    me = Object.assign({ socials: {} }, draft, { address: g("s-addr"), state: g("s-state"), city, pin: g("s-pin") });
    saveUser(me);
    DB.set("cm_session", me.email);
    track(me, "signup", "Created account");
    drawPlats();
    step(3);
  };

  /* STEP 3: connections with logos and the Connect pop-up */
  const drawPlats = () => {
    $("#plats").innerHTML = PLATS.map(([k, n]) => {
      const s = soc(me, k);
      return `<div class="plat"><div class="lg">${LOGOS[k]}</div><div class="pn"><b>${n}</b><span>${s ? esc("Connected as " + (s.name || s.handle)) : "Not connected"}</span></div><button class="mini ${s ? "done" : ""}" data-k="${k}">${s ? "Connected" : "Connect"}</button></div>`;
    }).join("");
  };
  $("#plats").onclick = e => { const k = e.target.dataset.k; if (k && !soc(me, k)) openConnect(k, me, drawPlats); };
  $("#to-dash").onclick = () => { location.href = "dashboard.html"; };
  $("#skip").onclick = () => { location.href = "dashboard.html"; };
}

/* ===== DASHBOARD DATA ===== */
const ICONS = {
  overview: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  plan: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  memory: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>',
  analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  channels: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  agent: '<path d="M12 3a6 6 0 0 0-6 6c0 2 1 3 2 4v3h8v-3c1-1 2-2 2-4a6 6 0 0 0-6-6zM9 20h6"/>'
};
const SECS = [
  ["overview", "Overview", "Your last 7 days at a glance"],
  ["plan", "Content plan", "What to do on each account to grow your reach"],
  ["memory", "Memory", "Your activity on ContentMind"],
  ["analytics", "Analytics", "Your role's market and how your posts performed"],
  ["channels", "Channels", "Connect accounts and track your goals"],
  ["settings", "Settings", "Your profile and account"],
  ["agent", "Agent memory (team)", "What Hindsight holds about this user. Team view only"]
];
const KIND = { login: "Sign in", logout: "Sign out", signup: "Sign up", ask: "Assistant", accept: "Plan", reject: "Plan", connect: "Channel", goal: "Goal" };
const GRP = { login: "access", logout: "access", signup: "access", ask: "assistant", accept: "plan", reject: "plan", connect: "channels", goal: "channels" };
const GROUPS = { all: "All", access: "Sign in and out", assistant: "Assistant", plan: "Plan", channels: "Channels" };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const GEN = ["10 productivity tips for your team", "Top trends to watch this year", "Why consistency matters", "Behind the scenes at our company", "Weekly roundup"];

// INDICATIVE ESTIMATES per role (not live market data): demand 0-100, 6-month growth %, rate range in INR per paid project or post, best format, income split.
const MARKET = {
  "Content creator": [82, 14, 8000, 45000, "Reels", [["Brand deals", 38], ["Platform ads", 22], ["Affiliate", 18], ["Subscriptions", 12], ["Services", 10]]],
  "Vlogger": [74, 9, 6000, 40000, "Long videos", [["Platform ads", 34], ["Brand deals", 30], ["Affiliate", 14], ["Memberships", 12], ["Merch", 10]]],
  "YouTuber": [79, 11, 10000, 80000, "Long videos", [["Platform ads", 42], ["Brand deals", 28], ["Affiliate", 12], ["Memberships", 10], ["Merch", 8]]],
  "Instagram influencer": [85, 12, 5000, 60000, "Reels", [["Brand deals", 50], ["Affiliate", 20], ["Services", 12], ["Platform ads", 10], ["Subscriptions", 8]]],
  "Blogger": [58, -2, 3000, 20000, "Articles", [["Affiliate", 32], ["Platform ads", 30], ["Brand deals", 20], ["Services", 12], ["Products", 6]]],
  "Podcaster": [66, 10, 5000, 30000, "Audio", [["Sponsors", 40], ["Platform ads", 22], ["Subscriptions", 18], ["Live events", 10], ["Merch", 10]]],
  "Photographer or videographer": [71, 7, 5000, 35000, "Photos and video", [["Client services", 44], ["Brand deals", 24], ["Licensing", 14], ["Courses", 10], ["Prints", 8]]],
  "Social media manager": [88, 16, 15000, 60000, "Reels", [["Monthly retainers", 45], ["Projects", 25], ["Ads management", 15], ["Courses", 10], ["Affiliate", 5]]],
  "Digital marketer": [90, 18, 20000, 90000, "Articles", [["Monthly retainers", 40], ["Projects", 28], ["Courses", 14], ["Affiliate", 10], ["Consulting", 8]]],
  "Brand or business owner": [76, 10, 10000, 80000, "Reels", [["Product sales", 55], ["Ads", 16], ["Partnerships", 13], ["Collaborations", 8], ["Services", 8]]]
};
const FORMAT_TIP = {
  "Reels": "Short vertical video (Reels and Shorts) gives the most reach for new accounts in this role.",
  "Long videos": "Long videos build deeper trust and earn more per view in this role. Use Shorts to get discovered.",
  "Articles": "Written content ranks in search and keeps paying over time. Promote it with short video.",
  "Audio": "Audio builds loyal listeners. Cut clips into Reels so new people find you.",
  "Photos and video": "Strong visuals sell your services. Reels of your process bring in clients."
};
const COLORS = ["#7b94ff", "#ffe45c", "#34d399", "#ff7a6e", "#c084fc"];

const m1 = p => p.views != null ? p.views : p.likes + p.comments;
const allPosts = u => PLATS.flatMap(([k]) => { const s = soc(u, k); return s ? (s.posts || []).map(p => ({ ...p, platform: k })) : []; }).sort((a, b) => new Date(b.date) - new Date(a.date));
const totalFollowers = u => PLATS.reduce((a, [k]) => { const s = soc(u, k); return a + (s && s.followers || 0); }, 0);
const bestPost = u => allPosts(u).slice().sort((a, b) => m1(b) - m1(a))[0];
function agg(u, from, to) {
  let views = 0, inter = 0, den = 0, posts = 0, hasV = false;
  for (const [k] of PLATS) {
    const s = soc(u, k); if (!s) continue;
    for (const p of s.posts || []) {
      const t = new Date(p.date).getTime(); if (t < from || t >= to) continue;
      posts++; inter += p.likes + p.comments;
      if (p.views != null) { views += p.views; den += p.views; hasV = true; } else den += s.followers || 0;
    }
  }
  return { views, inter, posts, hasV, er: den ? inter / den * 100 : 0 };
}
function pace(u, k) {
  const a = (u.snaps || {})[k] || []; if (a.length < 2) return null;
  const d = (a[a.length - 1][0] - a[0][0]) / 864e5; return d < 1 ? null : (a[a.length - 1][1] - a[0][1]) / d * 7;
}

/* Rate each post out of 5 stars from real numbers, with pros, cons and what to repeat */
function reviewPosts(posts) {
  const mv = posts.map(m1), med = median(mv) || 1;
  const ers = posts.filter(p => p.views).map(p => (p.likes + p.comments) / p.views), avg = mean(ers);
  const top = posts.slice().sort((x, y) => m1(y) - m1(x)), best = top[0];
  const dc = {}; top.slice(0, 3).forEach(p => { const d = dayName(p.date); dc[d] = (dc[d] || 0) + 1; });
  const bestDay = Object.keys(dc).sort((x, y) => dc[y] - dc[x])[0];
  const sv = posts.filter(p => p.secs && p.secs <= 60 && p.views != null).map(p => p.views);
  const lv = posts.filter(p => p.secs && p.secs > 60 && p.views != null).map(p => p.views);
  const bestFmt = best.secs ? (best.secs <= 60 ? "short" : "long") : "similar";
  return posts.map((p, i) => {
    const ratio = mv[i] / med, er = p.views ? (p.likes + p.comments) / p.views : null, pros = [], cons = [];
    let s = Math.min(ratio, 2) / 2;
    if (er != null && avg) s = 0.6 * s + 0.4 * Math.min(er / avg, 2) / 2;
    let stars = Math.max(1, Math.min(5, Math.round(1 + 4 * s)));
    const weak = ratio < 0.5 && (er == null || !avg || er < avg * 0.7), veryWeak = ratio < 0.25 && weak;
    stars = Math.max(veryWeak ? 1 : weak ? 2 : 3, stars);   // soft floor: 3 stars unless clearly weak
    if (ratio >= 1.25) pros.push("Reached " + Math.round((ratio - 1) * 100) + "% more people than your typical post");
    else if (ratio <= 0.75) cons.push("Reached " + Math.round((1 - ratio) * 100) + "% fewer people than your typical post");
    if (er != null && avg) { if (er >= avg * 1.15) pros.push("Viewers liked and commented more than usual"); else if (er <= avg * 0.85) cons.push("Fewer viewers reacted than usual"); }
    if (p.views && p.comments / p.views > 0.004) pros.push("Started a real conversation in the comments");
    else if (p.views && p.comments / p.views < 0.001) cons.push("Almost no comments. Ask a question to prompt replies");
    const tl = (p.title || "").length;
    if (tl > 70) cons.push("Title is long and may get cut off"); else if (tl >= 20 && tl <= 60) pros.push("Title length is easy to read");
    if (p.secs && sv.length && lv.length) {
      const sm = mean(sv) > mean(lv), isShort = p.secs <= 60, sw = sm === isShort;
      (sw ? pros : cons).push(isShort ? (sw ? "Short format is your strongest" : "Your long videos usually beat shorts") : (sw ? "Long format is your strongest" : "Your shorts usually beat long videos"));
    }
    const dn = dayName(p.date);
    if (bestDay && dn === bestDay) pros.push("Posted on " + dn + ", the day your top posts went out");
    else if (bestDay && ratio < 1) cons.push("Posted on " + dn + ". Your top posts went out on " + bestDay);
    if (!pros.length) pros.push("Steady result, but no standout strength");
    if (!cons.length) cons.push("No clear weakness in the numbers");
    const isShort = p.secs ? p.secs <= 60 : null;
    const next = stars >= 4
      ? "Repeat this recipe: " + (isShort === null ? "same" : isShort ? "short" : "long") + " format, a title of about " + tl + " characters, posted on " + dn + "."
      : "To reach more people, copy \"" + trim(best.title || "your top post", 45) + "\": a " + bestFmt + " format, posted on " + bestDay + ", with a " + (best.title || "").length + "-character title. End with a question to lift comments.";
    return { stars, pros, cons, next };
  });
}

/* tiny SVG charts */
const pts = (a, w, h, p) => { const mn = Math.min(...a), mx = Math.max(...a); return a.map((v, i) => [p + i * (w - 2 * p) / (a.length - 1), h - p - (v - mn) / (mx - mn || 1) * (h - 2 * p)]); };
const area = (a, label) => {
  const l = pts(a, 640, 220, 14).map(x => x.join(",")).join(" ");
  return `<svg viewBox="0 0 640 220" class="lc" role="img" aria-label="${label}"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b7cff" stop-opacity=".35"/><stop offset="1" stop-color="#5b7cff" stop-opacity="0"/></linearGradient></defs>${[55, 110, 165].map(y => `<line x1="0" x2="640" y1="${y}" y2="${y}" stroke="#2a3441"/>`).join("")}<polygon points="14,206 ${l} 626,206" fill="url(#ag)"/><polyline points="${l}" fill="none" stroke="#7b94ff" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
};
const bars = (v, l) => {
  const mx = Math.max(...v, 1), w = 640 / v.length;
  return `<svg viewBox="0 0 640 240" class="lc" role="img" aria-label="Reach per post">${v.map((x, i) => { const h = x / mx * 180; return `<rect x="${i * w + w * .15}" y="${200 - h}" width="${w * .7}" height="${h}" rx="4" fill="${x === mx ? "#ffe45c" : "#7b94ff"}"/><text x="${i * w + w / 2}" y="222" text-anchor="middle" fill="#8e9aa8" font-size="12">${l[i]}</text>`; }).join("")}</svg>`;
};
const CH_COL = { facebook: "#1877f2", instagram: "#d62976", youtube: "#ff0000" };
function monthly(u, k) {
  const real = (u.monthly || {})[k];
  if (real) return { rows: real, sample: false };
  const s = soc(u, k), f = (s && s.followers) || 0, r = rng("m" + k + ((s && s.handle) || "")), now = new Date();
  const rows = [5, 4, 3, 2, 1, 0].map(i => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1), g = Math.round(f * (0.012 + r() * 0.03)), l = Math.round(g * (0.15 + r() * 0.55));
    return { m: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), gained: g, lost: l };
  });
  return { rows, sample: true };
}
const donut = items => {
  const tot = items.reduce((a, x) => a + x[2], 0), R0 = 70, C = 2 * Math.PI * R0; let off = 0;
  const segs = items.map(x => {
    const len = x[2] / tot * C;
    const s = `<circle class="seg" data-seg="${x[0]}" tabindex="0" cx="90" cy="90" r="${R0}" fill="none" stroke="${CH_COL[x[0]]}" stroke-width="30" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`;
    off += len; return s;
  }).join("");
  return `<svg viewBox="0 0 180 180" class="donut" role="img" aria-label="Followers by channel">${segs}<text x="90" y="88" text-anchor="middle" fill="#e8edf3" font-size="18" font-weight="700">${fmt(tot)}</text><text x="90" y="106" text-anchor="middle" fill="#8e9aa8" font-size="10">total audience</text></svg>`;
};
const growthPanel = (u, k) => {
  const { rows, sample } = monthly(u, k), n = PLATS.find(x => x[0] === k)[1];
  const G = rows.reduce((a, r) => a + r.gained, 0), L = rows.reduce((a, r) => a + r.lost, 0), net = G - L;
  return `<div class="chh"><h3>${n}: last 6 months</h3>${sample ? '<span class="badge demo">Sample data</span>' : '<span class="badge live">Live</span>'}</div><table class="mt"><tr><th>Month</th><th>Gained</th><th>Lost</th><th>Net</th></tr>${rows.map(r => `<tr><td>${r.m}</td><td class="up">+${fmt(r.gained)}</td><td class="dn">−${fmt(r.lost)}</td><td>${r.gained - r.lost >= 0 ? "+" : "−"}${fmt(Math.abs(r.gained - r.lost))}</td></tr>`).join("")}<tr class="tot"><td>Total</td><td class="up">+${fmt(G)}</td><td class="dn">−${fmt(L)}</td><td>${net >= 0 ? "+" : "−"}${fmt(Math.abs(net))}</td></tr></table>`;
};
const pie = items => {
  const tot = items.reduce((a, x) => a + x[1], 0); let a0 = -Math.PI / 2;
  const arcs = items.map((x, i) => {
    const a1 = a0 + x[1] / tot * 2 * Math.PI, big = a1 - a0 > Math.PI ? 1 : 0;
    const d = `M80 80 L${80 + 70 * Math.cos(a0)} ${80 + 70 * Math.sin(a0)} A70 70 0 ${big} 1 ${80 + 70 * Math.cos(a1)} ${80 + 70 * Math.sin(a1)}Z`;
    a0 = a1; return `<path d="${d}" fill="${COLORS[i % 5]}"/>`;
  }).join("");
  return `<div class="pie"><svg viewBox="0 0 160 160" role="img" aria-label="Income split">${arcs}<circle cx="80" cy="80" r="38" fill="#151b23"/></svg><ul>${items.map((x, i) => `<li><i style="background:${COLORS[i % 5]}"></i>${x[0]}<b>${Math.round(x[1] / tot * 100)}%</b></li>`).join("")}</ul></div>`;
};
const starsHtml = n => `<span class="stars" aria-label="${n} out of 5 stars">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>`;

/* ===== DASHBOARD ===== */
function initDash() {
  const u = current();
  if (!u) { location.href = "auth.html"; return; }
  if (location.search.includes("admin=1")) localStorage.setItem("cm_admin", "1");
  const admin = localStorage.getItem("cm_admin") === "1";
  const S = SECS.filter(x => x[0] !== "agent" || admin);
  u.decided = u.decided || {}; u.goals = u.goals || {}; u.activity = u.activity || [];
u.targets = u.targets || []; u.city = u.city || ""; u.state = u.state || ""; u.role = u.role || "Content creator"; u.socials = u.socials || {};
  let sec = (location.hash || "#overview").slice(1), memOn = true, filt = "all", chat = [], busy = false;
  const f = u.name.split(" ")[0];
  const R = {};

  /* ---- plan ---- */
  function buildPlan() {
    if (!memOn) return GEN.map((t, i) => ({ id: "g" + i, day: DAYS[i], title: t, ch: "Any channel", why: "" }));
    const conn = PLATS.filter(([k]) => soc(u, k)), list = conn.length ? conn : PLATS, b = bestPost(u), role = u.role.toLowerCase();
    const pref = (MARKET[u.role] || MARKET["Content creator"])[4], topic = b ? trim(b.title, 40) : role + " basics";
    const med = median(allPosts(u).map(m1)) || 1;
    const T = [fm => fm + ': part 2 of "' + topic + '"', fm => fm + ": 3 mistakes to avoid as a " + role, fm => fm + ": behind the scenes of your latest post", fm => fm + ": answer your audience's top question", fm => fm + ": collaborate with a creator your audience already follows"];
    return T.map((t, i) => {
      const [k, n] = list[i % list.length], s = soc(u, k), g = u.goals[k];
      const fm = k === "instagram" ? "Reel" : k === "facebook" ? "Post" : (pref === "Long videos" ? "Video" : "Short");
      const why = [
        b ? 'Your best post "' + trim(b.title, 40) + '" earned ' + (m1(b) / med).toFixed(1) + "x your typical reach." : "No history yet, so this gives the agent its first data point.",
        g && s && s.followers != null ? n + " is " + fmt(Math.max(0, g - s.followers)) + " " + unitOf(k) + " from your goal. Posts that keep people watching win follows." : "Posts that keep people watching win follows.",
        "Behind-the-scenes posts build trust, which drives follows.",
        "Replying to comments lifts engagement and shows people you are active.",
        "Collaborations are the quickest way to reach a new audience."
      ][i];
      return { id: "d" + i, day: DAYS[i], title: t(fm), ch: n, why };
    });
  }
  const planRow = i => {
    const d = u.decided[i.id];
    return `<div class="item"><b>${i.day}</b><div><div class="t">${memOn ? "<mark>" + esc(i.title) + "</mark>" : esc(i.title)}<span class="tag">${esc(i.ch)}</span>${d && memOn ? `<span class="tag ${d}">${d === "accepted" ? "Accepted" : "Rejected"}</span>` : ""}</div><div class="why ${memOn ? "" : "mu"}">${memOn ? esc(i.why) : "Generic idea. No history used."}</div></div>${memOn && !d ? `<div class="acts"><button class="mini" data-acc="${i.id}">Accept</button><button class="mini" data-rej="${i.id}">Reject</button></div>` : "<span></span>"}</div>`;
  };
  const ctx = () => {
    const w = agg(u, Date.now() - 7 * 864e5, Date.now() + 1), b = bestPost(u);
    const ch = PLATS.filter(([k]) => soc(u, k)).map(([k, n]) => n + ": " + (soc(u, k).followers ?? "unknown") + " " + unitOf(k) + (u.goals[k] ? ", goal " + u.goals[k] : ""));
    return "Role: " + u.role + ". Audience: " + u.targets.join(", ") + ". City: " + u.city + ". Last 7 days: " + w.posts + " posts, " + w.views + " views, " + w.er.toFixed(1) + "% engagement. " + ch.join("; ") + "." + (b ? ' Best post: "' + b.title + '" (' + m1(b) + (b.views != null ? " views" : " interactions") + ")." : "");
  };
  const localAnswer = q => {
    q = q.toLowerCase(); const b = bestPost(u);
    const base = q.includes("plan") || q.includes("week") ? "Plan 3 posts this week: one value post, one behind-the-scenes, one question post."
      : q.includes("follow") || q.includes("grow") ? "Reply to comments within an hour, post at a steady time, and collaborate with one creator."
      : q.includes("gap") || q.includes("idea") ? "Make a part 2 of your best post and answer your audience's top question."
      : "Pick one format, post consistently, and end every post with a question.";
    return base + (memOn && b ? ' Your best post so far is "' + trim(b.title, 50) + '".' : "") + " (Backend offline. Start it for AI answers.)";
  };

  async function ask(text) {
    if (!text.trim() || busy) return;
    busy = true;
    const history = chat.slice(-6).map(c => ({ role: c[0] === "u" ? "user" : "assistant", content: c[1] }));
    chat.push(["u", text]); chat.push(["", "Thinking…"]); R.plan();
    let ans, note = "";
    try {
      const r = await fetch(API + "/api/ask", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: u.username || u.email, question: text, context: ctx(), memory_on: memOn, history, tone: (u.prefs || {}).tone || "Friendly" })
      });
      if (!r.ok) throw new Error("backend returned " + r.status);
      const d = await r.json(); ans = d.answer;
      if (d.source !== "groq") note = "\n\n[Groq problem: " + (d.error || "unknown") + "]";
    } catch (e) { ans = localAnswer(text); note = "\n\n[Backend not reachable: " + e.message + "]"; }
    chat.pop();
    chat.push(["", ans + note]); track(u, "ask", "Asked: " + text, trim(ans, 200), false);
    busy = false;
    if (sec === "plan") R.plan();
  }
  function decide(id, ok) {
    const i = buildPlan().find(x => x.id === id); if (!i) return;
    let text = "Accepted: " + i.title;
    if (!ok) { const r = prompt("Why are you rejecting this idea? The agent will remember."); if (r === null) return; text = "Rejected '" + i.title + "'" + (r.trim() ? ": " + r.trim() : "."); }
    u.decided[id] = ok ? "accepted" : "rejected";
    track(u, ok ? "accept" : "reject", text); toast("Saved"); R[sec]();
  }

  /* ---- channels ---- */
  const goalBlock = (k, n) => {
    const s = soc(u, k), g = u.goals[k], now = s.followers, unit = unitOf(k);
    if (now == null) return `<p class="hint">${n} keeps the ${unit} count private, so goal progress can't be calculated.</p>`;
    let h = `<div class="goalrow"><label for="g-${k}">Goal ${unit}</label><input class="in" id="g-${k}" type="number" min="1" inputmode="numeric" value="${g || ""}" placeholder="e.g. ${fmt(Math.ceil(now * 1.5 / 100) * 100)}"><button class="mini" data-goal="${k}">Save goal</button></div>`;
    if (g) {
      const pct = Math.min(100, now / g * 100), rem = Math.max(0, g - now), pc = pace(u, k);
      h += `<div class="pbar"><i style="width:${pct}%"></i></div><p class="gt"><b>${fmt(now)}</b> of <b>${fmt(g)}</b> ${unit} (${pct.toFixed(1)}%). ` +
        (rem ? `You are <b>${fmt(rem)}</b> ${unit} away. To reach it in 12 weeks, gain about <b>${fmt(Math.ceil(rem / 12))}</b> a week. ` +
          (pc === null ? "Your growth pace shows up after a day of tracking." : pc > 0 ? `At your tracked pace of +${fmt(Math.round(pc))} a week, it takes about ${fmt(Math.ceil(rem / pc))} weeks.` : "Your tracked growth is flat so far.") : "Goal reached. Set a higher one.") + "</p>";
    }
    return h;
  };
  const chCard = ([k, n]) => {
    const s = soc(u, k);
    return `<div class="card2"><div class="plat" style="padding-top:0"><div class="lg">${LOGOS[k]}</div><div class="pn"><b>${n}</b><span>${s ? esc("Connected as " + (s.name || s.handle)) + (s.followers != null ? " · " + fmt(s.followers) + " " + unitOf(k) : "") : "Not connected"}</span></div>${s ? `<span class="badge ${s.mode}">${s.mode === "live" ? "Live" : "Demo"}</span>` : ""}<button class="mini ${s ? "dng" : ""}" data-k="${k}">${s ? "Disconnect" : "Connect"}</button></div>${s ? goalBlock(k, n) : '<p class="hint">Connect to see your numbers and set a goal.</p>'}</div>`;
  };

  /* ---- sections ---- */
  R.overview = () => {
    const now = Date.now(), cur = agg(u, now - 7 * 864e5, now + 1), prev = agg(u, now - 14 * 864e5, now - 7 * 864e5);
    const conn = PLATS.filter(([k]) => soc(u, k)), live = conn.length && conn.every(([k]) => soc(u, k).mode === "live");
    const h = new Date().getHours(), greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const dl = (c, p) => p ? `<em class="${c >= p ? "up" : "dn"}">${c >= p ? "+" : ""}${((c - p) / p * 100).toFixed(1)}% vs last week</em>` : `<em class="hint">No data for last week</em>`;
    const pp = allPosts(u).slice(0, 10).reverse();
    $("#view").innerHTML = `<h2 class="gr">${greet}, ${esc(f)}</h2><p class="gs">${esc(u.role)} in ${esc(u.city)}, ${esc(u.state)}. Writing for ${esc(u.targets.join(", "))}. ${conn.length ? `<span class="badge ${live ? "live" : "demo"}">${live ? "Live data" : "Demo data"}</span>` : ""}</p>
    ${conn.length ? "" : `<div class="note2">No channels connected yet. <button class="link" data-go="channels">Connect a channel</button> to see your real numbers here.</div>`}
    <div class="kpis">
      <div class="kp"><span>Views, last 7 days</span><b>${cur.hasV ? fmt(cur.views) : "n/a"}</b>${cur.hasV ? dl(cur.views, prev.views) : ""}<small>${cur.hasV ? "Public view counts on posts from the last 7 days" : "Connected platforms don't share views publicly"}</small></div>
      <div class="kp"><span>Engagement rate</span><b>${cur.er.toFixed(1)}%</b>${dl(cur.er, prev.er)}<small>Likes and comments per view</small></div>
      <div class="kp"><span>Total followers</span><b>${fmt(totalFollowers(u))}</b><small>Across connected channels</small></div>
      <div class="kp"><span>Posts, last 7 days</span><b>${cur.posts}</b>${dl(cur.posts, prev.posts)}</div>
    </div>
    <div class="g2c"><div class="card2"><div class="chh"><h3>Reach on your last 10 posts</h3><small>Yellow is your best</small></div>${pp.length ? bars(pp.map(m1), pp.map(p => new Date(p.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }))) : '<p class="hint">Connect a channel to see your posts here.</p>'}</div>
    <div class="card2"><div class="chh"><h3>Recent activity</h3><button class="link" data-go="memory">View all</button></div><div class="feed">${u.activity.slice(0, 5).map(a => `<div class="fi"><small>${KIND[a.kind] || a.kind} · ${when(a.ts)}</small>${esc(a.text)}</div>`).join("") || '<p class="hint">Nothing yet.</p>'}</div></div></div>
    <div class="g2c r2"><div class="card2"><div class="chh"><h3>This week's plan</h3><button class="link" data-go="plan">Open plan</button></div>${buildPlan().slice(0, 3).map(planRow).join("")}</div>
    <div class="card2"><div class="chh"><h3>Goal progress</h3><button class="link" data-go="channels">Set goals</button></div>${conn.map(([k, n]) => { const s = soc(u, k), g = u.goals[k]; return `<div style="margin-bottom:14px"><b>${n}</b><div class="pbar"><i style="width:${g && s.followers != null ? Math.min(100, s.followers / g * 100) : 0}%"></i></div><small class="hint">${g && s.followers != null ? fmt(s.followers) + " of " + fmt(g) + " " + unitOf(k) : "No goal set"}</small></div>`; }).join("") || '<p class="hint">Connect a channel and set a goal.</p>'}</div></div>`;
  };

  R.plan = () => {
    const goals = PLATS.filter(([k]) => soc(u, k) && u.goals[k] && soc(u, k).followers != null).map(([k, n]) => { const rem = Math.max(0, u.goals[k] - soc(u, k).followers); return `<li><b>${n}:</b> ${fmt(rem)} ${unitOf(k)} to go. Aim for about ${fmt(Math.ceil(rem / 12))} a week with ${rem / 12 > 500 ? 5 : 3} posts a week, replies to comments within a day, and one collaboration a month.</li>`; });
    $("#view").innerHTML = `<div class="card2"><div class="chh"><h3>Your growth targets</h3><button class="link" data-go="channels">Set goals</button></div>${goals.length ? `<ul class="gl">${goals.join("")}</ul>` : '<p class="hint">Set a follower or subscriber goal in Channels and the plan will aim at it.</p>'}</div>
    <div class="card2" style="margin-top:18px"><div class="chh"><h3>${memOn ? "Using your history" : "Generic plan, memory off"}</h3><small>Accept or reject each idea. The agent learns from both.</small></div>${buildPlan().map(planRow).join("")}</div>
    <div class="card2 ask"><div class="chh"><h3>Ask your strategist</h3></div>
    <div class="msgs" id="msgs">${chat.map(c => `<div class="m ${c[0]}">${esc(c[1])}</div>`).join("") || `<div class="m">Hi ${esc(f)}. Ask for a plan, topic ideas or a draft.</div>`}</div>
    <div class="sug">${["Plan my week", "How do I gain followers faster?", "Find content gaps"].map(s => `<button class="mini" data-s="${s}">${s}</button>`).join("")}</div>
    <div class="send"><input class="in" id="ai-in" placeholder="Ask for a plan or a draft" aria-label="Message"><button class="btn sm" id="ai-go">Send</button></div></div>`;
    $("#ai-go").onclick = () => ask($("#ai-in").value);
    $("#ai-in").onkeydown = e => { if (e.key === "Enter") ask(e.target.value); };
    const m = $("#msgs"); m.scrollTop = m.scrollHeight;
  };

  R.memory = () => {
    const list = u.activity.filter(a => filt === "all" || GRP[a.kind] === filt);
    $("#view").innerHTML = `<div class="chips">${Object.keys(GROUPS).map(g => `<button class="chip ${filt === g ? "on" : ""}" data-f="${g}">${GROUPS[g]}</button>`).join("")}</div>
    <div class="card2"><div class="chh"><h3>${list.length} ${list.length === 1 ? "event" : "events"}</h3><small>Sign-in and sign-out times, assistant questions and plan choices</small></div>
    ${list.map(a => `<div class="logrow"><time>${when(a.ts)}</time><b>${KIND[a.kind] || a.kind}</b><div>${esc(a.text)}${a.detail ? `<small>${esc(a.detail)}</small>` : ""}</div></div>`).join("") || '<p class="hint">Nothing here yet.</p>'}</div>`;
  };

  R.analytics = () => {
    const m = MARKET[u.role] || MARKET["Content creator"], [dem, gr, lo, hi, pref, split] = m, fol = totalFollowers(u);
    const trend = [0, 1, 2, 3, 4, 5].map(i => Math.round(dem * (1 - gr / 100 * (5 - i) / 5)));
    const career = fol < 10000 ? (dem >= 80 ? "Join an agency or a brand team now. Demand is strong and a steady salary covers you while your audience grows." : "Build your audience for about 6 months before you leave any stable income.")
      : fol < 50000 ? "Mix both: take freelance brand deals and keep one retainer client for steady income." : "Go independent. Your audience can support direct brand deals and your own products.";
    const all = allPosts(u).slice(0, 20), sv = all.filter(p => p.secs && p.secs <= 60 && p.views != null).map(p => p.views), lv = all.filter(p => p.secs && p.secs > 60 && p.views != null).map(p => p.views);
    const own = sv.length && lv.length ? `In your own posts, shorts average ${fmt(Math.round(mean(sv)))} views and long videos average ${fmt(Math.round(mean(lv)))}. ${mean(sv) > mean(lv) ? "Lean into shorts." : "Lean into long videos."}` : "Post both short and long formats for a few weeks and this card will compare them using your own numbers.";
    const rv = all.length ? reviewPosts(all).slice(0, 8) : [], shown = all.slice(0, 8);
    $("#view").innerHTML = `<div class="note2">The market figures below are indicative estimates for planning, not live market data. The post ratings further down use your real numbers.</div>
    <div class="grid3"><div class="kp"><span>Demand for ${esc(u.role.toLowerCase())}s</span><b>${dem}/100</b><em class="${gr >= 0 ? "up" : "dn"}">${gr >= 0 ? "+" : ""}${gr}% in 6 months</em></div>
    <div class="kp"><span>Typical rate per paid project or post</span><b>₹${fmt(lo)} to ₹${fmt(hi)}</b><small>Indicative range</small></div>
    <div class="kp"><span>Best format for your role</span><b>${esc(pref)}</b><small>Based on the role</small></div></div>
    <div class="g2c"><div class="card2"><div class="chh"><h3>Demand trend, last 6 months</h3><small>Indicative</small></div>${area(trend, "Demand trend")}</div>
    <div class="card2"><div class="chh"><h3>How people in this role earn</h3><small>Indicative split</small></div>${pie(split)}</div></div>
    <div class="g2c r2"><div class="card2"><div class="chh"><h3>Join a company or work independently?</h3></div><p>${career}</p><p class="hint">Based on your demand score and ${fmt(fol)} total followers.</p></div>
    <div class="card2"><div class="chh"><h3>Videos or reels?</h3></div><p>${FORMAT_TIP[pref]}</p><p class="hint" style="margin-top:10px">${own}</p></div></div>
    <h2 class="sech">Your posts so far</h2>
    ${rv.length ? `<div class="note2">Average rating: <b>${(mean(rv.map(r => r.stars))).toFixed(1)} out of 5</b> across your last ${rv.length} posts. Ratings compare each post with your own typical reach and engagement.</div>` +
      shown.map((p, i) => `<div class="rv"><div class="rvh"><div><h4>${esc(trim(p.title || "Untitled", 90))}</h4><div class="rvm"><span>${LOGOS[p.platform].replace("<svg", "<svg ")}${(PLATS.find(x => x[0] === p.platform) || [])[1]}</span><span>${new Date(p.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>${p.views != null ? `<span>${fmt(p.views)} views</span>` : ""}<span>${fmt(p.likes)} likes</span><span>${fmt(p.comments)} comments</span></div></div>${starsHtml(rv[i].stars)}</div>
      <div class="pc"><div class="pro"><h5>What worked</h5><ul>${rv[i].pros.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="con"><h5>What to improve</h5><ul>${rv[i].cons.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div></div>
      <div class="nx"><b>Next time:</b> ${esc(rv[i].next)}</div></div>`).join("")
      : '<div class="card2"><p class="hint">Connect a channel and your past posts will be rated here with pros, cons and what to repeat.</p><button class="btn sm" style="margin-top:12px" data-go="channels">Connect a channel</button></div>'}`;
  };

  R.channels = () => {
    $("#view").innerHTML = `<div class="card2"><div class="chh"><h3>Data connections</h3><small>Which keys the backend has</small></div><div class="chips" id="apistat" style="margin:0"><span class="hint">Checking backend…</span></div></div>
    ${(() => {
      const items = PLATS.filter(([k]) => soc(u, k) && soc(u, k).followers != null).map(([k, n]) => [k, n, soc(u, k).followers]);
      if (!items.length) return "";
      const tot = items.reduce((a, x) => a + x[2], 0) || 1;
      return `<div class="card2" style="margin-top:18px"><div class="chh"><h3>Audience split</h3><small>Hover or tap a slice</small></div><div class="dwrap"><div>${donut(items)}<ul class="lg2">${items.map(x => `<li><i style="background:${CH_COL[x[0]]}"></i>${x[1]}<b>${Math.round(x[2] / tot * 100)}%</b></li>`).join("")}</ul></div><div id="gpanel">${growthPanel(u, items[0][0])}</div></div></div>`;
    })()}
    <div style="display:grid;gap:18px;margin-top:18px">${PLATS.map(chCard).join("")}</div>
    <p class="hint" style="margin-top:14px">Live means the backend read your real public stats. Demo means no API key is set for that platform yet, so sample numbers are shown.</p>`;
    const show = k => { const p = $("#gpanel"); if (!p) return; p.innerHTML = growthPanel(u, k); $$(".seg").forEach(s => s.classList.toggle("on", s.dataset.seg === k)); };
    $$(".seg").forEach(s => { s.onmouseenter = s.onfocus = s.onclick = () => show(s.dataset.seg); });
    fetch(API + "/api/health").then(r => r.json()).then(d => {
      const el = $("#apistat"); if (!el) return;
      el.innerHTML = [["YouTube key", d.youtube], ["Meta key (Facebook, Instagram)", d.meta], ["AI assistant key", d.groq], ["Hindsight memory", d.hindsight]].map(x => `<span class="badge ${x[1] ? "live" : "demo"}">${x[0]}: ${x[1] ? "on" : "missing"}</span>`).join(" ");
    }).catch(() => { const el = $("#apistat"); if (el) el.innerHTML = '<span class="badge Low">Backend offline. Start it with uvicorn.</span>'; });
  };

  R.settings = () => {
    const ag = u.dob ? calcAge(u.dob) : null;
    const rows = [["Full name", u.name], ["Username", u.username], ["Email", u.email], ["Mobile", "+91 " + u.mobile], ["Date of birth", (u.dob || "") + (ag ? " (" + ageText(ag) + ")" : "")], ["Role", u.role], ["Audience", u.targets.join(", ")], ["Address", [u.address, u.city, u.state, u.pin].filter(Boolean).join(", ")]];
    $("#view").innerHTML = `<div class="card2"><div class="chh"><h3>Profile</h3></div><dl class="dl">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl></div>
    <div class="card2" style="margin-top:18px"><div class="chh"><h3>Account</h3></div><div class="acts2"><button class="mini dng" data-x="del">Delete account</button></div></div>
    <div class="card2" style="margin-top:18px"><div class="chh"><h3>Preferences</h3></div>
      <div class="goalrow"><label for="p-tone">Strategist tone</label><select class="in" id="p-tone">${["Friendly", "Direct", "Professional"].map(t => `<option ${((u.prefs || {}).tone || "Friendly") === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="goalrow"><label for="p-ppw">Posts per week</label><select class="in" id="p-ppw">${[3, 5, 7].map(n => `<option ${((u.prefs || {}).ppw || 5) === n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <label style="display:flex;gap:8px;margin:12px 0"><input type="checkbox" id="p-dg" ${(u.prefs || {}).digest !== false ? "checked" : ""}> Weekly summary</label>
      <button class="mini" data-x="savep">Save preferences</button></div>
    <div class="card2" style="margin-top:18px"><div class="chh"><h3>Data and privacy</h3></div><div class="acts2"><button class="mini" data-x="export">Download my data</button><button class="mini" data-x="clear">Clear activity history</button></div></div>`;
  };

  R.agent = () => {
    $("#view").innerHTML = `<div class="note2">Team view. This is what the agent keeps in Hindsight about this user. Regular users never see this page.</div>
    <div class="card2"><div class="chh"><h3>Hindsight recall</h3><small id="hs">Checking…</small></div><div class="feed" id="hsl"></div></div>
    <div class="card2" style="margin-top:18px"><div class="chh"><h3>Events sent to memory</h3><small>Local mirror</small></div><div class="feed">${u.activity.slice(0, 30).map(a => `<div class="fi"><small>${KIND[a.kind] || a.kind} · ${when(a.ts)}</small>${esc(a.text)}</div>`).join("") || '<p class="hint">Nothing yet.</p>'}</div></div>`;
    fetch(API + "/api/agent-memory?user=" + encodeURIComponent(u.username || u.email)).then(r => r.json()).then(d => {
      if (!$("#hs")) return;
      $("#hs").textContent = d.hindsight ? "Hindsight connected" : "Hindsight not connected";
      $("#hsl").innerHTML = (d.items || []).map(x => `<div class="fi">${esc(x)}</div>`).join("") || '<p class="hint">Nothing recalled yet.</p>';
    }).catch(() => { if (!$("#hs")) return; $("#hs").textContent = "Backend offline"; $("#hsl").innerHTML = '<p class="hint">Start the backend to see Hindsight memory.</p>'; });
  };

  /* ---- live refresh of connected channels ---- */
  async function refresh() {
    let changed = false;
    for (const [k] of PLATS) {
      const s = soc(u, k); if (!s || s.mode !== "live") continue;
      try {
        const r = await fetch(API + "/api/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: k, handle: s.handle }) });
        if (!r.ok) continue; const d = await r.json(); if (d.mode !== "live") continue;
        u.socials[k] = { ...s, name: d.name, followers: d.followers, posts: d.posts, fetched: Date.now() }; snap(u, k); changed = true;
      } catch (e) { /* backend offline: keep saved numbers */ }
    }
    if (changed) { saveUser(u); if (sec === "overview" || sec === "analytics") R[sec](); }
  }

  /* ---- shell ---- */
  const go = s => {
    if (!S.some(x => x[0] === s)) s = "overview";
    sec = s; try { history.replaceState(null, "", "#" + s); } catch (e) {}
    $$("#nav .nv").forEach(b => b.classList.toggle("on", b.dataset.go === s));
    const m = S.find(x => x[0] === s);
    $("#ttl").textContent = m[1]; $("#sbt").textContent = m[2];
    try { R[s](); } catch (e) {
  console.error(e);
  $("#view").innerHTML = '<div class="card2"><h3>This section failed to load</h3><p class="hint">' + esc(e.message) + '</p></div>';
}
scrollTo(0, 0);
  };
  $("#nav").innerHTML = S.map(([k, n]) => `<button class="nv" data-go="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>${n}</button>`).join("");
  $("#av").textContent = u.name[0].toUpperCase(); $("#who").textContent = u.name; $("#role").textContent = u.role;
  $("#nav").onclick = e => { const b = e.target.closest("button"); if (b) go(b.dataset.go); };
  $("#memsw").onclick = e => { memOn = !memOn; e.currentTarget.classList.toggle("on", memOn); if (["overview", "plan"].includes(sec)) R[sec](); };
  $("#out").onclick = () => { track(u, "logout", "Signed out"); localStorage.removeItem("cm_session"); setTimeout(() => { location.href = "auth.html"; }, 150); };

  $("#view").onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    const d = t.dataset;
    if (d.go) return go(d.go);
    if (d.acc) return decide(d.acc, true);
    if (d.rej) return decide(d.rej, false);
    if (d.s) return ask(d.s);
    if (d.f) { filt = d.f; return R.memory(); }
    if (d.goal) {
      const n = Math.floor(Number($("#g-" + d.goal).value));
      if (!n || n < 1) return toast("Enter a goal above zero");
      u.goals[d.goal] = n; track(u, "goal", "Set " + d.goal + " goal to " + fmt(n) + " " + unitOf(d.goal)); return R.channels();
    }
    if (d.k) {
      if (soc(u, d.k)) { delete u.socials[d.k]; track(u, "connect", "Disconnected " + d.k); R[sec](); }
      else openConnect(d.k, u, () => R[sec]());
      return;
    }
    if (d.x === "savep") { u.prefs = { tone: $("#p-tone").value, ppw: +$("#p-ppw").value, digest: $("#p-dg").checked }; saveUser(u); return toast("Preferences saved"); }
    if (d.x === "export") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...u, pw: undefined }, null, 2)], { type: "application/json" })); a.download = "contentmind-data.json"; a.click(); return; }
    if (d.x === "clear" && confirm("Clear your activity history?")) { u.activity = []; saveUser(u); toast("Cleared"); return R.settings(); }
    if (d.x === "del" && confirm("Delete your account and all saved data on this device?")) {
      DB.set("cm_users", users().filter(x => x.email !== u.email)); localStorage.removeItem("cm_session"); location.href = "auth.html";
    }
  };
  go(sec);
  refresh();
}

/* ===== start the right page ===== */
const PAGE = document.body.dataset.page;
if (PAGE === "auth") initAuth();
if (PAGE === "dashboard") initDash();
