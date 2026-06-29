import { Fragment, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { jsPDF } from "jspdf";
import labSyncLogo from "./assets/labsync-logo.svg";
import { scheduleTimetable } from "./lib/universityScheduler.js";
import LabSyncNotifications from "./LabSyncNotifications.jsx";
import FacultyManagement from "./FacultyManagement.jsx";
import AcademicCourseManagement from "./AcademicCourseManagement.jsx";

const ICON_PATHS = {
  overview: "M4 6.5A2.5 2.5 0 0 1 6.5 4h4A2.5 2.5 0 0 1 13 6.5v4A2.5 2.5 0 0 1 10.5 13h-4A2.5 2.5 0 0 1 4 10.5v-4Zm7 0A2.5 2.5 0 0 1 13.5 4h4A2.5 2.5 0 0 1 20 6.5v2A2.5 2.5 0 0 1 17.5 11h-4A2.5 2.5 0 0 1 11 8.5v-2ZM4 17.5A2.5 2.5 0 0 1 6.5 15h2A2.5 2.5 0 0 1 11 17.5v2A2.5 2.5 0 0 1 8.5 22h-2A2.5 2.5 0 0 1 4 19.5v-2Zm11.5-2.5h4A2.5 2.5 0 0 1 22 17.5v2A2.5 2.5 0 0 1 19.5 22h-4A2.5 2.5 0 0 1 13 19.5v-2A2.5 2.5 0 0 1 15.5 15Z",
  location: "M12 21s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11Zm0-8.5A2.5 2.5 0 1 1 12 7a2.5 2.5 0 0 1 0 5.5Z",
  users: "M16 19c0-2.2-1.8-4-4-4H8c-2.2 0-4 1.8-4 4M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 6c0-1.7-1-3.2-2.5-3.8M17 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  academic: "M12 4 2 9l10 5 8.5-4.25V17H22V9L12 4Zm-7 8.5V16c0 2.2 3.1 4 7 4s7-1.8 7-4v-3.5L12 17l-7-4.5Z",
  building2: "M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M5 22V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v18",
  calendar: "M7 3v2H5.5A2.5 2.5 0 0 0 3 7.5v11A2.5 2.5 0 0 0 5.5 21h13A2.5 2.5 0 0 0 21 18.5v-11A2.5 2.5 0 0 0 18.5 5H17V3h-2v2H9V3H7Zm12 7H5v8.5c0 .3.2.5.5.5h13c.3 0 .5-.2.5-.5V10Z",
  chart: "M5 19V5h2v14H5Zm6 0V11h2v8h-2Zm6 0V8h2v11h-2Z",
  archive: "M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v3A1.5 1.5 0 0 1 18.5 10h-13A1.5 1.5 0 0 1 4 8.5v-3Zm2 6h12V18A2 2 0 0 1 16 20H8a2 2 0 0 1-2-2v-6Zm4 2v2h4v-2H10Z",
  books: "M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 1 5 17.5v-13Zm2 .5v12.5c0 .3.2.5.5.5H17V5H7.5A.5.5 0 0 0 7 5Z",
  door: "M6 4h12v18H6V4Zm2 2v14h8V6H8Zm2 5h4v2h-4v-2Z",
  clipboard: "M8 3.5A2.5 2.5 0 0 1 10.5 1h3A2.5 2.5 0 0 1 16 3.5V5h2.5A1.5 1.5 0 0 1 20 6.5v14A1.5 1.5 0 0 1 18.5 22h-13A1.5 1.5 0 0 1 4 20.5v-14A1.5 1.5 0 0 1 5.5 5H8V3.5Zm2 1.5h4V4h-4v1Z",
  trash: "M5 7h14M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7m-6 0v11.5A1.5 1.5 0 0 0 10.5 20h3a1.5 1.5 0 0 0 1.5-1.5V7M10 11v5m4-5v5",
  bell: "M12 22a2.4 2.4 0 0 0 2.3-1.7h-4.6A2.4 2.4 0 0 0 12 22Zm7-5H5l1.6-1.8c.6-.7.9-1.5.9-2.4V9.8A4.5 4.5 0 0 1 12 5.3a4.5 4.5 0 0 1 4.5 4.5v3c0 .9.3 1.7.9 2.4L19 17Z",
  megaphone: "M3 11v2a2 2 0 0 0 2 2h1l4 4h2v-6h2l6 3V4l-6 3H6a3 3 0 0 0-3 3Zm15.5-4.2v10.4L16 15V7.8l2.5-1Z",
  gear: "M19.4 13.5a7.6 7.6 0 0 0 .1-1.5 7.6 7.6 0 0 0-.1-1.5l2-1.5-2-3.4-2.4.7a7.8 7.8 0 0 0-2.6-1.5L14 2h-4l-.4 2.8a7.8 7.8 0 0 0-2.6 1.5L4.6 5.6l-2 3.4 2 1.5a7.6 7.6 0 0 0-.1 1.5 7.6 7.6 0 0 0 .1 1.5l-2 1.5 2 3.4 2.4-.7a7.8 7.8 0 0 0 2.6 1.5L10 22h4l.4-2.8a7.8 7.8 0 0 0 2.6-1.5l2.4.7 2-3.4-2-1.5ZM12 15.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4Z",
  timetable: "M7 2h2v3H7V2Zm8 0h2v3h-2V2Zm-10 5h14v13H5V7Zm2 2v9h10V9H7Zm2 2h2v2H9v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2H9v-2Zm4 0h2v2h-2v-2Z",
  home: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-8.5Z",
  user: "M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4.4 0-8 2.7-8 6v1h16v-1c0-3.3-3.6-6-8-6Z",
  inbox: "M4 5h16v10H4V5Zm0 10 2.5 4h11L20 15h-5.2a2.8 2.8 0 0 1-4.6 0H4Z",
  mail: "M4 6h16v12H4V6Zm2 2 6 4 6-4H6Zm0 8h12V9.2l-6 4-6-4V16Z",
  coffee: "M6 7h10v4a5 5 0 0 1-5 5H9a3 3 0 0 1-3-3V7Zm12 1h1a2 2 0 0 1 0 4h-1V8Zm-2 10H5v2h11v-2Z",
  sparkles: "M12 2l1.7 4.7L18.4 8.4 13.7 10.1 12 14.8 10.3 10.1 5.6 8.4l4.7-1.7L12 2Zm6.5 9.5 1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1 1-2.8Z",
  menu: "M4 6h16M4 12h16M4 18h16",
  x: "M6 6l12 12M18 6 6 18",
  search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm9 2-4.35-4.35",
  filter: "M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z",
  check: "M20 6 9 17l-5-5",
  refreshCcw: "M3 12a9 9 0 0 1 15-6l2-2v6h-6l2-2A7 7 0 1 0 19 12",
  logout: "M10 17l5-5-5-5M15 12H3",
}

function SystemIcon({ name, size = 18, className = "", style = {}, title }) {
  const path = ICON_PATHS[name]

  if (!path) return null

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : "presentation"}
      className={className}
      style={{ display: "inline-block", verticalAlign: "-0.15em", ...style }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {title ? <title>{title}</title> : null}
      <path d={path} />
    </svg>
  )
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "")
  const expanded = normalized.length === 3
    ? normalized.split("").map((char) => char + char).join("")
    : normalized
  const numeric = Number.parseInt(expanded, 16)

  if (Number.isNaN(numeric)) return [59, 130, 246]

  return [
    (numeric >> 16) & 255,
    (numeric >> 8) & 255,
    numeric & 255,
  ]
}

function buildTimetableCardStyle(baseColor, tone, isConflictFocused) {
  const [red, green, blue] = hexToRgb(baseColor)
  const theoryAlphaStart = 0.09
  const theoryAlphaEnd = 0.17
  const practicalAlphaStart = 0.18
  const practicalAlphaEnd = 0.30
  const startAlpha = tone === "practical" ? practicalAlphaStart : theoryAlphaStart
  const endAlpha = tone === "practical" ? practicalAlphaEnd : theoryAlphaEnd

  return {
    "--timetable-accent": baseColor,
    background: `linear-gradient(135deg, rgba(${red}, ${green}, ${blue}, ${startAlpha}), rgba(${red}, ${green}, ${blue}, ${endAlpha}))`,
    borderColor: isConflictFocused ? "#e11d48" : `rgba(${red}, ${green}, ${blue}, 0.28)`,
    boxShadow: isConflictFocused ? "0 0 0 2px rgba(225, 29, 72, 0.18)" : "var(--timetable-card-shadow)",
  }
}

function formatGroupLabel(groupNames, fallback = "Group") {
  const labels = Array.isArray(groupNames)
    ? groupNames
    : typeof groupNames === "string"
      ? groupNames.split(/\s*(?:\+|&|\band\b)\s*/i).map(name => name.trim())
      : []

  const normalized = labels
    .map((label) => String(label || "").trim())
    .filter(Boolean)

  if (!normalized.length) return fallback
  if (normalized.length === 1) return normalized[0]
  if (normalized.length === 2) return `${normalized[0]} and ${normalized[1]}`
  return `${normalized.slice(0, -1).join(", ")}, and ${normalized[normalized.length - 1]}`
}

// ─── Palette & Globals ────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,300&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --ink:    #0e1a2b;
    --muted:  #5b6f88;
    --line:   #d4dff0;
    --paper:  #f0f5fd;
    --white:  #ffffff;
    --navy:   #0b2a5c;
    --blue:   #1353c8;
    --sky:    #3b82f6;
    --teal:   #0d9488;
    --amber:  #d97706;
    --rose:   #e11d48;
    --green:  #16a34a;
    --panel:  rgba(255,255,255,0.92);
    --radius: 14px;
    --shadow: 0 4px 24px rgba(11,42,92,0.10);
    --shadow-lg: 0 12px 48px rgba(11,42,92,0.18);
    --timetable-grid-line: rgba(148,163,184,.32);
    --timetable-header-bg: #eef4ff;
    --timetable-side-bg: #f8fbff;
    --timetable-card-shadow: 0 4px 12px rgba(15,23,42,.08);
    --timetable-card-shadow-hover: 0 8px 18px rgba(15,23,42,.14);
    color-scheme: light;
    font-family: 'DM Sans', sans-serif;
  }

  body { background: var(--paper); color: var(--ink); }

  .login-wrap {
    min-height: 100vh;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0;
  }

  .login-hero {
    background: linear-gradient(135deg, #0b2a5c 0%, #1a4d8f 100%);
    color: white;
    padding: 3rem 2.5rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow-y: auto;
  }

  .login-form-side {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;
    background: var(--paper);
  }
  .login-card {
    width: 100%;
    max-width: 420px;
    background: rgba(255,255,255,0.96);
    border: 1px solid rgba(212,223,240,0.95);
    border-radius: 24px;
    box-shadow: 0 18px 60px rgba(11,42,92,0.14);
    padding: 2.25rem;
  }
  .login-card h2 { font-family: 'DM Serif Display', serif; font-size:1.9rem; margin-bottom:.3rem; }
  .login-card .sub { color: var(--muted); font-size:.9rem; margin-bottom:2rem; }

  .hero-top {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 2.5rem;
  }
  .hero-logo {
    font-size: 1.6rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .hero-logo-icon {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
  
  .hero-middle {
    flex: 1;
  }
  .hero-eyebrow {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    opacity: 0.8;
    margin-bottom: 0.6rem;
  }
  .hero-tagline {
    font-size: 2rem;
    font-weight: 700;
    margin-bottom: 0.9rem;
    line-height: 1.2;
  }
  .hero-tagline em {
    font-style: italic;
    opacity: 0.9;
  }
  .hero-sub {
    font-size: 0.95rem;
    opacity: 0.85;
    margin-bottom: 2rem;
    line-height: 1.6;
  }
  
  .hero-features {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .hero-feature {
    display: flex;
    gap: 0.8rem;
  }
  .hero-feature-icon {
    font-size: 1.8rem;
    flex-shrink: 0;
  }
  .hero-feature-text {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }
  .hero-feature-text strong {
    font-size: 0.95rem;
  }
  .hero-feature-text span {
    font-size: 0.8rem;
    opacity: 0.75;
  }
  
  .hero-bottom {
    font-size: 0.8rem;
    opacity: 0.7;
    line-height: 1.5;
  }
  .hero-bottom p {
    margin: 0;
  }

  @media (max-width: 1024px) {
    .login-wrap {
      grid-template-columns: 1fr;
    }
    .login-hero {
      display: none;
    }
  }

  .field { display:flex; flex-direction:column; gap:.4rem; margin-bottom:1.1rem; }
  .field label { font-size:.82rem; font-weight:600; color:var(--muted); letter-spacing:.04em; text-transform:uppercase; }
  .field input, .field select {
    border: 1.5px solid var(--line); border-radius: 9px;
    padding: .65rem .9rem; font-size:.95rem; font-family: inherit;
    color: var(--ink); background: var(--paper);
    transition: border-color .18s, box-shadow .18s;
    outline: none;
  }
  .field input:focus, .field select:focus { border-color: var(--sky); box-shadow: 0 0 0 3px rgba(59,130,246,.14); }

  .role-selector { display:grid; grid-template-columns:1fr 1fr; gap:.6rem; margin-bottom:1.4rem; }
  .role-btn {
    border: 1.5px solid var(--line); border-radius: 10px;
    padding:.6rem .5rem; text-align:center; cursor:pointer;
    background: var(--paper); font-size:.85rem; font-weight:500;
    transition: all .18s; user-select:none;
  }
  .role-btn:hover { border-color: var(--sky); background: #eff6ff; }
  .role-btn.active { border-color: var(--blue); background: #eff6ff; color: var(--blue); font-weight:700; }
  .role-icon { font-size:1.4rem; display:block; margin-bottom:.25rem; }

  .btn-primary {
    width:100%; background: var(--blue); color:white;
    border:none; border-radius:10px; padding:.78rem 1.2rem;
    font-size:.97rem; font-weight:600; cursor:pointer; font-family:inherit;
    transition: background .18s, transform .1s, box-shadow .18s;
    box-shadow: 0 4px 14px rgba(19,83,200,.35);
  }
  .btn-primary:hover { background: #0f47b0; transform:translateY(-1px); box-shadow: 0 6px 20px rgba(19,83,200,.4); }
  .btn-primary:active { transform:translateY(0); }

  .err-msg { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius:8px; padding:.6rem .9rem; font-size:.85rem; margin-bottom:1rem; }
  .info-msg { background: #ecfeff; border: 1px solid #a5f3fc; color: #155e75; border-radius:8px; padding:.6rem .9rem; font-size:.85rem; margin-bottom:1rem; }
  .auth-note { font-size:.78rem; color: var(--muted); margin-bottom: .8rem; }
  .password-wrap { display:flex; gap:.5rem; align-items:center; }
  .password-wrap input { flex:1; }
  .toggle-pass {
    border: 1.5px solid var(--line);
    border-radius: 8px;
    background: var(--white);
    color: var(--muted);
    font-size: .78rem;
    padding: .45rem .7rem;
    cursor: pointer;
  }
  .toggle-pass:hover { border-color: var(--sky); color: var(--blue); }
  .remember-row { display:flex; align-items:center; justify-content:space-between; gap: .5rem; margin-bottom: 1rem; }
  .remember-row label { display:flex; align-items:center; gap:.45rem; font-size:.82rem; color:var(--muted); }
  .auth-links { display:flex; align-items:center; justify-content:space-between; gap: .8rem; margin-top: .9rem; flex-wrap:wrap; }
  .auth-link { background:none; border:none; padding:0; color: var(--blue); font-size:.82rem; cursor:pointer; text-decoration:underline; }
  .auth-link:hover { color:#0f47b0; }
  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255,255,255,.35);
    border-top-color: #fff;
    border-radius: 50%;
    display: inline-block;
    animation: spin .6s linear infinite;
    vertical-align: middle;
    margin-right: .4rem;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ── DASHBOARD SHELL ── */
  .dash-shell { display:flex; min-height:100vh; }

  .sidebar {
    width: 230px; flex-shrink:0;
    background: var(--navy);
    color: white;
    display: flex; flex-direction: column;
    padding: 1.6rem 0 1.2rem;
    position: sticky; top:0; height:100vh;
    overflow-y:auto;
  }
  .sidebar-logo {
    font-family:'DM Serif Display',serif;
    font-size:1.35rem;
    padding:0 1.4rem 1.4rem;
    border-bottom:1px solid rgba(255,255,255,.1);
    display:flex;
    align-items:center;
    gap:.55rem;
  }
  .sidebar-logo img { width: 26px; height: 26px; object-fit: contain; }
  .sidebar-user { padding:.9rem 1.4rem 1rem; border-bottom:1px solid rgba(255,255,255,.1); }
  .sidebar-user .name { font-weight:600; font-size:.92rem; }
  .sidebar-user .role-tag { font-size:.75rem; color:rgba(255,255,255,.55); margin-top:.15rem; }

  .sidebar-nav { flex:1; padding:.8rem 0; }
  .nav-item {
    display:flex; align-items:center; gap:.7rem;
    padding:.62rem 1.4rem; font-size:.87rem; font-weight:500;
    color: rgba(255,255,255,.65); cursor:pointer;
    border-left: 3px solid transparent;
    transition: all .15s; user-select:none;
  }
  .nav-item:hover { color:white; background:rgba(255,255,255,.06); }
  .nav-item.active { color:white; border-left-color: var(--sky); background:rgba(59,130,246,.14); }
  .nav-icon { font-size:1.05rem; width:20px; text-align:center; flex-shrink:0; }

  .sidebar-foot { padding:.8rem 1.4rem 0; border-top:1px solid rgba(255,255,255,.1); }
  .logout-btn { background:none; border:1px solid rgba(255,255,255,.2); color:rgba(255,255,255,.7); border-radius:8px; padding:.5rem 1rem; cursor:pointer; font-size:.83rem; font-family:inherit; transition: all .15s; width:100%; }
  .logout-btn:hover { background:rgba(255,255,255,.1); color:white; }

  .main-area { flex:1; min-width:0; display:flex; flex-direction:column; }

  .topbar {
    background: var(--white); border-bottom: 1px solid var(--line);
    padding: .85rem 2rem; display:flex; align-items:center; justify-content:space-between;
    position:sticky; top:0; z-index:10;
  }
  .topbar-left { display:flex; align-items:center; gap:.85rem; min-width:0; }
  .topbar-title { font-family:'DM Serif Display',serif; font-size:1.25rem; }
  .topbar-right { display:flex; align-items:center; gap:1rem; }
  .topbar-menu-btn {
    display:none; align-items:center; justify-content:center;
    width:2.4rem; height:2.4rem; border-radius:10px;
    border:1px solid var(--line); background:var(--white); color:var(--ink);
    cursor:pointer; flex-shrink:0;
  }
  .topbar-menu-btn:hover { background:#f8fafc; }
  .notif-dot { position:relative; cursor:pointer; }
  .notif-dot span { position:absolute; top:-4px; right:-4px; background:var(--rose); color:white; border-radius:999px; font-size:.65rem; min-width:16px; height:16px; display:flex; align-items:center; justify-content:center; font-weight:700; }
  .avatar { width:34px; height:34px; border-radius:50%; background:var(--blue); color:white; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:.88rem; transition:all .15s; }
  .avatar.clickable { cursor:pointer; }
  .avatar.clickable:hover { background:#0f47b0; transform:scale(1.08); }
  .avatar-wrapper { position:relative; }

  .dash-backdrop { display:none; }

  @media (max-width: 900px) {
    .dash-shell { display:block; }
    .sidebar-toggle-btn { display:none !important; }
    .sidebar {
      position:fixed; inset:0 auto 0 0; width:280px !important; max-width:85vw;
      transform:translateX(-100%); transition:transform .25s ease;
      z-index:40; box-shadow:0 20px 45px rgba(15,23,42,.28);
    }
    .dash-shell.nav-open .sidebar { transform:translateX(0); }
    .main-area { min-height:100vh; }
    .topbar { padding:.8rem 1rem; gap:.75rem; }
    .topbar-left { flex:1; }
    .topbar-title { font-size:1.1rem; }
    .topbar-menu-btn { display:inline-flex; }
    .content { padding:1.2rem 1rem 1.5rem; }
    .dash-backdrop {
      display:block; position:fixed; inset:0; z-index:30;
      background:rgba(15,23,42,.45); backdrop-filter:blur(1px);
    }
  }

  /* ── PROFILE DROPDOWN TAB ── */
  .profile-dropdown {
    position:absolute; top:100%; right:0; margin-top:0.5rem;
    background:var(--white); border-radius:12px; box-shadow:0 4px 16px rgba(0,0,0,.15);
    width:320px; max-height:400px; overflow-y:auto; z-index:100;
    animation:slideDown .2s ease-out; border:1px solid var(--line);
  }
  @keyframes slideDown { from { transform:translateY(-8px); opacity:0; } to { transform:translateY(0); opacity:1; } }
  .profile-dropdown-header {
    background:linear-gradient(135deg, var(--blue), #1e5bc8); color:white;
    padding:1rem; border-radius:12px 12px 0 0;
    display:flex; align-items:center; justify-content:space-between;
  }
  .profile-dropdown-header-left { display:flex; align-items:center; gap:0.75rem; }
  .profile-dropdown-avatar {
    width:40px; height:40px; border-radius:50%; background:rgba(255,255,255,.2);
    display:flex; align-items:center; justify-content:center; font-weight:700; font-size:1rem;
  }
  .profile-dropdown-info h4 { margin:0; font-size:0.95rem; }
  .profile-dropdown-info p { margin:0.1rem 0 0; font-size:0.75rem; opacity:0.9; }
  .profile-dropdown-body { padding:1rem; }
  .profile-dropdown-row {
    display:grid; grid-template-columns:100px 1fr; gap:0.5rem; margin-bottom:0.8rem;
    font-size:0.85rem;
  }
  .profile-dropdown-row:last-child { margin-bottom:0; }
  .profile-dropdown-label { font-weight:600; color:var(--muted); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.03em; }
  .profile-dropdown-value { color:var(--ink); word-break:break-word; font-weight:500; }

  .content { flex:1; padding:1.8rem 2rem; }

  /* ── PANELS & CARDS ── */
  .panel {
    background: var(--panel); border: 1px solid var(--line);
    border-radius: var(--radius); padding: 1.4rem 1.5rem;
    box-shadow: var(--shadow); margin-bottom:1.2rem;
  }
  .panel h3 { font-family:'DM Serif Display',serif; font-size:1.15rem; margin-bottom:.9rem; }
  .panel-row { display:flex; align-items:center; justify-content:space-between; margin-bottom:.9rem; }
  .panel-row h3 { margin-bottom:0; }

  .kpi-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:1rem; margin-bottom:1.2rem; }
  @media(max-width:900px){ .kpi-grid { grid-template-columns:repeat(2,1fr); } }
  .kpi-card {
    background: var(--white); border:1px solid var(--line); border-radius: var(--radius);
    padding:1.1rem 1.3rem; box-shadow: var(--shadow);
  }
  .kpi-label { font-size:.78rem; font-weight:600; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; margin-bottom:.4rem; }
  .kpi-value { font-family:'DM Serif Display',serif; font-size:2rem; color:var(--navy); }
  .kpi-value.warn { color: var(--rose); }
  .kpi-value.ok { color: var(--teal); }

  .dash-grid { display:grid; grid-template-columns:1.4fr 1fr; gap:1.2rem; margin-bottom:1.2rem; }
  @media(max-width:900px){ .dash-grid { grid-template-columns:1fr; } }

  @media (max-width: 720px) {
    .content { padding: 1rem; }
    .panel { padding: 1rem; }
    .panel-row { flex-direction: column; align-items: stretch; gap: .65rem; }
    .kpi-grid { grid-template-columns: 1fr; gap: .75rem; }
    .kpi-card { padding: .95rem 1rem; }
    .kpi-value { font-size: 1.7rem; }
    .module-grid { grid-template-columns: 1fr; }
    .week-grid { grid-template-columns: 1fr; }
    .role-hero { padding: 1.1rem 1rem; }
    .role-hero h3 { font-size: 1.1rem; line-height: 1.25; }
    .role-hero p { font-size: .85rem; }
  }

  /* ── TABLES ── */
  .table-wrap { overflow-x:auto; }
  table { width:100%; border-collapse:collapse; font-size:.88rem; }
  th { text-align:left; font-size:.75rem; font-weight:700; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; padding:.55rem .8rem; border-bottom:2px solid var(--line); }
  td { padding:.6rem .8rem; border-bottom:1px solid var(--line); color:var(--ink); }
  tr:last-child td { border-bottom:none; }
  tr:hover td { background: #f7f9fd; }

  /* ── BADGES ── */
  .badge { display:inline-flex; align-items:center; border-radius:999px; padding:.18rem .65rem; font-size:.74rem; font-weight:600; }
  .badge-blue { background:#eff6ff; color:#1d4ed8; }
  .badge-teal { background:#f0fdfa; color:#0f766e; }
  .badge-amber { background:#fffbeb; color:#b45309; }
  .badge-rose { background:#fff1f2; color:#be123c; }
  .badge-green { background:#f0fdf4; color:#15803d; }

  /* ── BUTTONS ── */
  .btn { border:none; border-radius:9px; padding:.52rem 1.1rem; font-size:.87rem; font-weight:600; cursor:pointer; font-family:inherit; transition: all .15s; }
  .btn-blue { background: var(--blue); color:white; box-shadow:0 2px 8px rgba(19,83,200,.28); }
  .btn-blue:hover { background:#0f47b0; transform:translateY(-1px); }
  .btn-indigo { background: #4f46e5; color:white; box-shadow:0 2px 8px rgba(79,70,229,.22); }
  .btn-indigo:hover { background:#4338ca; transform:translateY(-1px); }
  .btn-slate { background: #334155; color:white; box-shadow:0 2px 8px rgba(51,65,85,.18); }
  .btn-slate:hover { background:#1f2937; transform:translateY(-1px); }
  .btn-teal { background: var(--teal); color:white; box-shadow:0 2px 8px rgba(13,148,136,.22); }
  .btn-teal:hover { background:#0f766e; transform:translateY(-1px); }
  .btn-green { background: var(--green); color:white; box-shadow:0 2px 8px rgba(22,163,74,.22); }
  .btn-green:hover { background:#15803d; transform:translateY(-1px); }
  .btn-outline { background:transparent; border:1.5px solid var(--line); color:var(--muted); }
  .btn-outline:hover { border-color:var(--sky); color:var(--blue); }
  .btn-danger {
    background: linear-gradient(180deg, #ef4444 0%, #dc2626 100%);
    color: white;
    box-shadow: 0 2px 10px rgba(220,38,38,.22);
  }
  .btn-danger:hover {
    background: linear-gradient(180deg, #dc2626 0%, #b91c1c 100%);
    transform: translateY(-1px);
    box-shadow: 0 8px 18px rgba(220,38,38,.28);
  }
  .btn-sm { padding:.35rem .8rem; font-size:.8rem; }
  .btn-row { display:flex; gap:.6rem; flex-wrap:wrap; }

  .confirm-overlay {
    position: fixed;
    inset: 0;
    background: rgba(8, 15, 29, 0.62);
    backdrop-filter: blur(10px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1600;
    padding: 1rem;
  }
  .confirm-modal {
    width: min(100%, 520px);
    background: linear-gradient(180deg, rgba(255,255,255,.98), rgba(248,251,255,.98));
    border: 1px solid rgba(212,223,240,.95);
    border-radius: 24px;
    box-shadow: 0 26px 80px rgba(11,42,92,.24);
    padding: 1.4rem 1.45rem 1.2rem;
  }
  .confirm-modal-header {
    display: flex;
    align-items: flex-start;
    gap: .9rem;
    margin-bottom: .85rem;
  }
  .confirm-modal-icon {
    width: 44px;
    height: 44px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    background: linear-gradient(180deg, #fee2e2, #fecaca);
    color: #b91c1c;
    box-shadow: inset 0 0 0 1px rgba(185,28,28,.08);
  }
  .confirm-modal-title {
    margin: 0;
    font-family: 'DM Serif Display', serif;
    font-size: 1.55rem;
    line-height: 1.15;
    color: var(--ink);
  }
  .confirm-modal-copy {
    margin: .45rem 0 0;
    color: var(--muted);
    line-height: 1.55;
    font-size: .95rem;
  }
  .confirm-modal-meta {
    margin-top: .85rem;
    padding: .85rem .95rem;
    border-radius: 16px;
    background: #f8fbff;
    border: 1px solid var(--line);
    color: var(--ink);
    font-size: .9rem;
    line-height: 1.45;
  }
  .confirm-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: .7rem;
    margin-top: 1.2rem;
    flex-wrap: wrap;
  }

  .alloc-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .9rem;
    flex-wrap: wrap;
    padding: .9rem 1rem;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: linear-gradient(180deg, rgba(255,255,255,.96), rgba(248,251,255,.94));
    box-shadow: var(--shadow);
  }
  .alloc-toolbar-group {
    display: flex;
    align-items: center;
    gap: .6rem;
    flex-wrap: wrap;
  }
  .alloc-toolbar-actions .btn { min-width: 110px; }
  .alloc-toolbar-export {
    margin-left: auto;
  }
  .alloc-export-label {
    font-size: .76rem;
    font-weight: 700;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: .06em;
  }
  .alloc-toolbar select {
    min-width: 130px;
    border: 1.5px solid var(--line);
    border-radius: 10px;
    padding: .5rem .75rem;
    font: inherit;
    color: var(--ink);
    background: var(--paper);
    outline: none;
  }
  .alloc-toolbar select:focus {
    border-color: var(--sky);
    box-shadow: 0 0 0 3px rgba(59,130,246,.14);
  }

  /* ── FORM GRID ── */
  .form-grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:.8rem; }
  .form-grid input, .form-grid select, .form-grid textarea {
    border:1.5px solid var(--line); border-radius:9px; padding:.6rem .8rem;
    font-size:.88rem; font-family:inherit; color:var(--ink); background:var(--paper);
    outline:none; transition: border-color .18s;
    position: relative;
    z-index: 2;
    pointer-events: auto;
  }
  .form-grid input:focus, .form-grid select:focus, .form-grid textarea:focus { border-color:var(--sky); }
  .form-full { grid-column: 1/-1; }

  /* ── ROLE HERO ── */
  .role-hero {
    background: linear-gradient(135deg, var(--navy), #163c80);
    color: white; border-color: transparent;
  }
  .role-hero h3 { color:white; }
  .role-hero p { color:rgba(255,255,255,.75); font-size:.9rem; margin-top:.3rem; }

  /* ── WEEK CARDS ── */
  .week-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:.8rem; }
  @media(max-width:1000px){ .week-grid { grid-template-columns:repeat(3,1fr); } }
  @media(max-width:650px){ .week-grid { grid-template-columns:1fr 1fr; } }
  .week-card { background:var(--white); border:1px solid var(--line); border-radius:12px; overflow:hidden; }
  .week-head { background:var(--navy); color:white; padding:.55rem .8rem; display:flex; justify-content:space-between; align-items:center; font-size:.82rem; font-weight:600; }
  .week-body { padding:.7rem .8rem; }
  .week-session { display:flex; flex-direction:column; gap:.15rem; padding:.45rem 0; border-bottom:1px solid var(--line); }
  .week-session:last-child { border-bottom:none; }
  .week-time { font-size:.75rem; color:var(--muted); }
  .week-course { font-weight:600; font-size:.85rem; }
  .week-venue { font-size:.78rem; color:var(--muted); }
  .empty-note { font-size:.8rem; color:var(--muted); font-style:italic; }

  /* ── MODULE CARDS ── */
  .module-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:.8rem; }
  .module-card { border:1px solid var(--line); border-radius:12px; padding:1rem; background:var(--paper); }
  .timetable-session-card {
    min-height: 60px;
    max-height: 220px;
    min-width: 140px;
    padding: 8px;
    border-radius: 12px;
    font-size: 10px;
    line-height: 1.3;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    overflow: hidden;
    position: relative;
    transition: all 0.2s ease;
    box-shadow: var(--timetable-card-shadow);
    border: 1px solid var(--timetable-grid-line);
    color: var(--ink);
    backdrop-filter: blur(10px);
  }
  .timetable-session-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--timetable-card-shadow-hover);
  }
  .timetable-session-card strong {
    font-size: 12px;
    font-weight: 700;
    line-height: 1.1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    letter-spacing: .01em;
  }
  .timetable-session-top,
  .timetable-session-middle,
  .timetable-session-bottom,
  .timetable-session-line {
    white-space: normal;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .timetable-session-top {
    display: flex;
    justify-content: space-between;
    gap: .4rem;
    align-items: center;
    min-width: 0;
  }
  .timetable-session-top strong {
    flex: 1 1 auto;
    min-width: 0;
  }
  .timetable-session-middle {
    display: grid;
    min-width: 0;
    gap: 1px;
  }
  .timetable-session-name {
    font-size: 10px;
    font-weight: 600;
    color: var(--ink);
  }
  .timetable-session-group {
    font-size: 10px;
    font-weight: 500;
    color: var(--muted);
  }
  .timetable-session-bottom {
    display: grid;
    gap: 1px;
    min-width: 0;
  }
  .timetable-session-bottom span {
    font-size: 10px;
    font-weight: 500;
    line-height: 1.25;
    color: var(--ink);
  }
  .timetable-session-line {
    min-width: 0;
  }
  .timetable-session-badges {
    display: flex;
    gap: .3rem;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
  }
  .timetable-session-badge {
    padding: 2px 6px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 600;
    line-height: 1;
    border: 1px solid rgba(148,163,184,.24);
    background: rgba(255,255,255,.72);
    backdrop-filter: blur(8px);
    white-space: nowrap;
  }
  .timetable-session-badge.badge-theory { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
  .timetable-session-badge.badge-practical { background: #ecfdf5; color: #15803d; border-color: #bbf7d0; }
  .timetable-session-badge.badge-shared { background: #f5f3ff; color: #7c3aed; border-color: #ddd6fe; }
  .timetable-session-time { font-size: 10px; font-weight: 700; letter-spacing: .01em; }
  .timetable-session-lecturer { font-size: 10px; color: var(--muted); }
  .timetable-grid-wrap {
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--white);
    overflow: auto;
    overflow-x: auto;
    max-height: 72vh;
    box-shadow: var(--shadow);
    scrollbar-gutter: stable both-edges;
    width: 100%;
    max-width: 100%;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x pan-y;
  }
  .timetable-grid-table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    min-width: 1060px;
    table-layout: fixed;
  }
  .timetable-grid-table thead th {
    position: sticky;
    top: 0;
    z-index: 3;
    background: var(--timetable-header-bg);
    border-bottom: 1px solid var(--line);
    border-right: 1px solid var(--line);
    color: var(--ink);
    font-size: .72rem;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    padding: .75rem .55rem;
    white-space: nowrap;
  }
  .timetable-grid-table thead th:first-child {
    left: 0;
    position: sticky;
    z-index: 4;
  }
  .timetable-grid-table tbody td {
    vertical-align: top;
    padding: .35rem;
    border-right: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: rgba(255,255,255,.35);
  }
  .timetable-grid-table tbody tr { height: auto; min-height: 96px; }
  .timetable-grid-table tbody td:first-child {
    position: sticky;
    left: 0;
    z-index: 2;
    background: var(--timetable-side-bg);
    font-weight: 700;
    color: var(--ink);
    white-space: nowrap;
    min-width: 160px;
  }
  .timetable-grid-table tbody td > .timetable-session-card { width: 100%; height: auto; }
  .timetable-grid-table th:last-child,
  .timetable-grid-table td:last-child { border-right: 0; }
  .timetable-grid-table tbody tr:last-child td { border-bottom: 0; }
  @media (max-width: 980px) {
    .timetable-grid-wrap { max-height: 68vh; }
    .timetable-grid-table { min-width: 980px; }
  }
  @media (max-width: 768px) {
    .content { padding: .85rem .8rem 1rem; }
    .panel { padding: 1rem; }
    .timetable-grid-wrap {
      max-height: none;
      border-radius: 14px;
    }
    .timetable-grid-table {
      min-width: 900px;
    }
    .timetable-grid-table thead th {
      padding: .65rem .45rem;
      font-size: .68rem;
    }
    .timetable-grid-table tbody td:first-child {
      min-width: 120px;
      font-size: .82rem;
    }
    .timetable-grid-table tbody td {
      padding: .3rem;
    }
    .timetable-session-card {
      min-width: 128px;
      min-height: 58px;
      padding: 7px;
    }
    .timetable-session-card strong {
      font-size: 11px;
    }
    .timetable-session-name,
    .timetable-session-group,
    .timetable-session-bottom span,
    .timetable-session-time,
    .timetable-session-lecturer {
      font-size: 9px;
    }
  }
  .module-detail-shell {
    background: linear-gradient(180deg, #f8fffd 0%, #f1fbf8 100%);
    border-top: 1px solid rgba(13, 148, 136, 0.14);
    border-bottom: 1px solid var(--line);
    padding: 1.1rem 1.2rem 1.2rem;
  }
  .module-detail-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .module-detail-code {
    font-size: .72rem;
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: .25rem;
  }
  .module-detail-code-value {
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--ink);
    line-height: 1.1;
  }
  .module-detail-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: .9rem 1.1rem;
    margin-bottom: 1rem;
  }
  .module-detail-stat {
    background: rgba(255,255,255,.72);
    border: 1px solid rgba(13, 148, 136, .10);
    border-radius: 12px;
    padding: .8rem .9rem;
    box-shadow: 0 1px 0 rgba(11,42,92,0.03);
  }
  .module-detail-stat-label {
    font-size: .7rem;
    font-weight: 700;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: .06em;
    margin-bottom: .3rem;
  }
  .module-detail-stat-value {
    font-size: .98rem;
    font-weight: 600;
    color: var(--ink);
  }
  .module-detail-badge {
    display: inline-flex;
    align-items: center;
    gap: .35rem;
  }
  .module-detail-table {
    border: 1px solid rgba(13, 148, 136, .12);
    border-radius: 12px;
    overflow: hidden;
    background: rgba(255,255,255,.8);
  }
  .module-detail-table table { font-size: .86rem; }
  .module-detail-table th { background: rgba(240, 253, 250, .9); }
  .module-detail-table td, .module-detail-table th { padding: .7rem .85rem; }
  .module-detail-note {
    margin-top: 1rem;
    color: var(--muted);
    font-style: italic;
    font-size: .88rem;
  }

  /* ── NOTIFICATIONS ── */
  .notif-row { display:flex; gap:.8rem; align-items:flex-start; padding:.7rem 0; border-bottom:1px solid var(--line); }
  .notif-row:last-child { border-bottom:none; }
  .notif-icon { width:32px; height:32px; border-radius:50%; background:#eff6ff; color:var(--blue); display:flex; align-items:center; justify-content:center; font-size:.9rem; flex-shrink:0; margin-top:.1rem; }
  .notif-body .title { font-weight:600; font-size:.88rem; }
  .notif-body .meta { font-size:.78rem; color:var(--muted); margin-top:.15rem; }
  .notif-body .msg { font-size:.84rem; color:var(--muted); margin-top:.2rem; }
  .notif-unread .notif-icon { background: #fef3c7; color:var(--amber); }

  /* ── UTIL BAR ── */
  .util-bar-wrap { background:var(--line); border-radius:999px; height:6px; margin-top:.4rem; overflow:hidden; }
  .util-bar-fill { background: var(--sky); height:100%; border-radius:999px; transition: width .5s; }
  .util-stat { margin-bottom:.8rem; }
  .util-label { display:flex; justify-content:space-between; font-size:.83rem; }

  /* ── ALERT / TOAST ── */
  .toast {
    position:fixed; bottom:1.5rem; right:1.5rem; z-index:999;
    background:var(--navy); color:white; border-radius:12px;
    padding:.85rem 1.3rem; font-size:.88rem; box-shadow:var(--shadow-lg);
    max-width:340px; animation: slideUp .25s ease;
  }
  .toast.success { background: var(--teal); }
  .toast.error { background: var(--rose); }
  @keyframes slideUp { from { transform:translateY(20px); opacity:0; } to { transform:translateY(0); opacity:1; } }

  /* ── CONFLICTS ── */
  .conflict-card { border:1.5px solid #fecaca; background:#fff5f5; border-radius:12px; padding:1rem 1.2rem; margin-bottom:.8rem; }
  .conflict-card h4 { color:var(--rose); font-size:.9rem; margin-bottom:.4rem; }
  .conflict-card p { font-size:.84rem; color:var(--muted); }

  /* ── SETTINGS ── */
  .setting-row { display:flex; align-items:center; justify-content:space-between; padding:.75rem 0; border-bottom:1px solid var(--line); }
  .setting-row:last-child { border-bottom:none; }
  .setting-label { font-size:.9rem; font-weight:500; }
  .setting-sub { font-size:.78rem; color:var(--muted); margin-top:.1rem; }
  .toggle { position:relative; width:40px; height:22px; }
  .toggle input { opacity:0; width:0; height:0; }
  .slider { position:absolute; cursor:pointer; inset:0; background:var(--line); border-radius:999px; transition:.2s; }
  .slider::before { content:''; position:absolute; width:16px; height:16px; left:3px; bottom:3px; background:white; border-radius:50%; transition:.2s; }
  input:checked + .slider { background:var(--blue); }
  input:checked + .slider::before { transform:translateX(18px); }
`;

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3001";

// ─── Data ─────────────────────────────────────────────────────────────────────
const initDb = () => ({
  faculties: FACULTIES,
  academicCourses: ACADEMIC_COURSES,
  venues: [
    { id: "v1", name: "Lab A1", capacity: 40, type: "Computer LAB", faculties: ["ict", "eng"], hasProjector: true, hasSmartScreen: true },
    { id: "v2", name: "Hall B2", capacity: 120, type: "Lecture Hall", faculties: ["ict", "ms", "eng"], hasProjector: true },
  ],
  courses: [],
  users: [
    { id: "u1", name: "Leila Moyo", email: "admin@campus.edu", role: "Admin", courses: [], password: "demo", settings: { emailNotif: true, inAppNotif: true, compact: false } },
    { id: "u2", name: "Sam Dube", email: "scheduler@campus.edu", role: "Scheduler", courses: [], password: "demo", settings: { emailNotif: true, inAppNotif: true, compact: false } },
    { id: "u3", name: "Dr Ndlovu", email: "ndlovu@campus.edu", role: "Lecturer", courses: ["c1", "c3"], password: "demo", settings: { emailNotif: true, inAppNotif: true, compact: false } },
    { id: "u4", name: "Dr Dlamini", email: "dlamini@campus.edu", role: "Lecturer", courses: ["c2", "c4"], password: "demo", settings: { emailNotif: true, inAppNotif: true, compact: false } },
    { id: "u5", name: "Aisha Khan", studentNumber: "222883571", email: "222883571@tut4life.ac.za", role: "Student", courses: ["c1", "c2"], password: "demo", settings: { emailNotif: false, inAppNotif: true, compact: false } },
    { id: "u6", name: "Piet Naidoo", studentNumber: "222883572", email: "222883572@tut4life.ac.za", role: "Student", courses: ["c2", "c3"], password: "demo", settings: { emailNotif: false, inAppNotif: true, compact: false } },
  ],
  allocations: [],
  notifications: [
    { id: "n1", fromUserId: "u2", toRole: "All", toUserId: null, title: "Welcome to LabSync", message: "The new scheduling platform is live!", createdAt: new Date().toISOString(), readBy: [] },
    { id: "n2", fromUserId: "u1", toRole: "Lecturer", toUserId: null, title: "Welcome to LabSync", message: "Semester 1 timetables are now available.", createdAt: new Date().toISOString(), readBy: [] },
  ],
  roomRequests: [],
  logs: [],
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
const toMin = (t) => {
  if (typeof t !== "string") return Number.NaN;
  const parts = t.split(":");
  if (parts.length !== 2) return Number.NaN;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN;
  return hours * 60 + minutes;
};
const overlaps = (a0, a1, b0, b1) => {
  const aStart = toMin(a0);
  const aEnd = toMin(a1);
  const bStart = toMin(b0);
  const bEnd = toMin(b1);
  if (![aStart, aEnd, bStart, bEnd].every(Number.isFinite)) return false;
  return aStart < bEnd && bStart < aEnd;
};
const nextId = (prefix, list) => {
  const nums = list.map((x) => parseInt(x.id.replace(prefix, ""), 10)).filter(Number.isFinite);
  return `${prefix}${nums.length ? Math.max(...nums) + 1 : 1}`;
};
const fmt = (iso) => new Date(iso).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const fmtDate = (d) => new Date(d + "T00:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
const initials = (name) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const getCourseFaculty = (course) => course?.faculty || course?.facultyId || course?.facultyName || "";
// Robust enrollment check: support user.courses containing either course IDs or module codes (case-insensitive)
const userHasCourse = (user, course) => {
  if (!user || !course) return false;
  const entries = (user.courses || []).map((x) => String(x || "").toLowerCase());
  const id = String(course.id || "").toLowerCase();
  const code = String(course.code || "").toLowerCase();
  return entries.includes(id) || (code && entries.includes(code));
};
const getAutoAllocations = (db) => (db.allocations || []).filter((allocation) => allocation.generatedBy === "auto" || allocation.generatedBy === "manual");
const getTimetableContext = (selectedFaculty, selectedYearOfStudy, selectedSemesterType, db) => {
  const courses = (db.courses || [])
    .filter((course) => getCourseFaculty(course) === selectedFaculty)
    .filter((course) => (selectedYearOfStudy ? String(course.yearOfStudy || "") === String(selectedYearOfStudy) : true))
    .filter((course) => semesterMatchesSelection(course.semesterType, selectedSemesterType));

  const lecturerUsers = (db.users || []).filter((user) => user.role === 'Lecturer').filter((user) => {
    const userFaculty = user.facultyId || user.faculty || user.facultyName || "";
    if (!userFaculty) return true;
    return String(userFaculty) === String(selectedFaculty);
  });

  return { courses, lecturerUsers };
};
const getConflictPairs = (db) => {
  const pairs = [];
  const allocations = getAutoAllocations(db);
  allocations.forEach((a, i) => {
    allocations.forEach((b, j) => {
      if (j <= i) return;
      if (a.date === b.date && (a.venueId === b.venueId || a.lecturerId === b.lecturerId) && overlaps(a.startTime, a.endTime, b.startTime, b.endTime)) {
        pairs.push({ id: `${a.id}-${b.id}`, allocationIds: [a.id, b.id] });
      }
    });
  });
  return pairs;
};
const PERSIST_KEY = "lab_sync_generated_allocations_v1";
const persistAutoAllocations = (currentDb) => {
  try {
    // Persist both auto-generated and manual allocations so manual entries survive refresh
    const arr = (currentDb.allocations || []).filter((a) => a.generatedBy === "auto" || a.generatedBy === "manual");
    localStorage.setItem(PERSIST_KEY, JSON.stringify(arr));
  } catch (e) {
    // ignore
  }
};
const roleTabs = {
  Admin:     ["overview", "venues", "users", "faculties", "academicCourses", "courses", "reports", "notify", "settings"],
  Scheduler: ["overview", "allocations", "archives", "room-requests", "notifications", "notify", "settings"],
  Lecturer:  ["overview", "modules", "room-request", "notifications", "notify", "settings"],
  Student:   ["overview", "timetable", "notifications", "settings"],
};
const tabMeta = {
  overview:     { label: "Overview",        icon: "overview" },
  venues:       { label: "Venues",          icon: "location" },
  users:        { label: "Users",           icon: "users" },
  courses:      { label: "Module Management", icon: "academic" },
  faculties:    { label: "Faculty Management", icon: "building2" },
  academicCourses: { label: "Academic Courses", icon: "books" },
  allocations:  { label: "Allocations",     icon: "calendar" },
  reports:      { label: "Reports",         icon: "chart" },
  archives:     { label: "Archives",        icon: "archive" },
  modules:      { label: "Modules",         icon: "books" },
  "room-request": { label: "Room Request",  icon: "door" },
  "room-requests": { label: "Room Requests", icon: "clipboard" },
  notifications: { label: "Notifications",  icon: "bell" },
  notify:       { label: "Notify",         icon: "megaphone" },
  settings:     { label: "Settings",        icon: "gear" },
  timetable:    { label: "Timetable",       icon: "timetable" },
};

const STUDENT_DOMAIN = "@tut4life.ac.za";
const STAFF_DOMAIN = "@tut.ac.za";

const LAB_TYPES = [
  { id: "computer-lab", label: "Computer LAB" },
  { id: "lecture-hall", label: "Lecture Hall" },
];

const THEORY_VENUE_TYPES = new Set(["Lecture Hall"]);

let FACULTIES = [
  { id: "ict", label: "Information and Communication Technology (ICT)" },
  { id: "ms", label: "Management Science" },
  { id: "eng", label: "Engineering" },
];

let ACADEMIC_COURSES = [
  { id: "ict-cs-mainstream", name: "Computer Science (Mainstream)", facultyId: "ict", durationYears: 3 },
  { id: "ict-cs-foundation", name: "Computer Science (Foundation)", facultyId: "ict", durationYears: 4 },
  { id: "ms-bims-admin", name: "Business and Information Management Services (Administration)", facultyId: "ms", durationYears: 3 },
  { id: "ms-management-entrepreneurship", name: "Management and Entrepreneurship", facultyId: "ms", durationYears: 3 },
  { id: "ms-hr", name: "People Management and Development (HR)", facultyId: "ms", durationYears: 3 },
  { id: "eng-hc-electrical", name: "Higher Certificate in Electrical Engineering", facultyId: "eng", durationYears: 1 },
  { id: "eng-diploma-electrical", name: "Diploma in Electrical Engineering", facultyId: "eng", durationYears: 3 },
  { id: "eng-bachelor-electrical", name: "Bachelor in Electrical Engineering", facultyId: "eng", durationYears: 3 },
];

const YEAR_OF_STUDY_OPTIONS = [
  { value: "F", label: "F (Foundation)" },
  { value: "1", label: "Year 1" },
  { value: "2", label: "Year 2" },
  { value: "3", label: "Year 3" },
];

const SEMESTER_TYPE_OPTIONS = [
  { value: "S1", label: "S1 (Semester 1)" },
  { value: "S2", label: "S2 (Semester 2)" },
  { value: "YEAR", label: "Year (Full-year module)" },
];

const yearsForCourseDuration = (durationYears) => {
  if (Number(durationYears) === 4) return ["F", "1", "2", "3"];
  if (Number(durationYears) === 1) return ["1"];
  return ["1", "2", "3"];
};

const getFacultyCourseCatalog = (academicCourses, facultyId) =>
  (academicCourses || []).filter((entry) => entry.facultyId === facultyId);

const toYearLabel = (yearValue) => {
  if (yearValue === "F") return "Foundation";
  if (["1", "2", "3"].includes(String(yearValue))) return `Year ${yearValue}`;
  return "-";
};

const normalizeSemesterType = (semesterType) => String(semesterType || "").trim().toUpperCase();

const semesterMatchesSelection = (courseSemesterType, selectedSemesterType) => {
  const normalizedCourseSemester = normalizeSemesterType(courseSemesterType);
  const normalizedSelectedSemester = normalizeSemesterType(selectedSemesterType);
  if (!normalizedSelectedSemester) return true;
  if (normalizedSelectedSemester === "S1") return normalizedCourseSemester === "S1" || normalizedCourseSemester === "YEAR";
  if (normalizedSelectedSemester === "S2") return normalizedCourseSemester === "S2" || normalizedCourseSemester === "YEAR";
  return normalizedCourseSemester === normalizedSelectedSemester;
};

const allocationSemesterMatchesSelection = (allocation, selectedSemesterType) => {
  const semesterType = allocation?.semesterType || allocation?.courseSemesterType || "";
  return semesterMatchesSelection(semesterType, selectedSemesterType);
};

const normalizeVenueType = (type) => {
  if (LAB_TYPES.some((labType) => labType.label === type)) return type;
  if (type === "lab") return "Computer LAB";
  if (type === "lecture") return "Lecture Hall";
  return LAB_TYPES[0].label;
};

const isHashedPassword = (value) => typeof value === "string" && value.startsWith("h$");

const hashPassword = (value) => {
  const input = String(value ?? "");
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return `h$${Math.abs(hash).toString(36)}`;
};

const verifyPassword = (plaintext, hashedPassword) => {
  return hashPassword(plaintext) === hashedPassword;
};

const normalizeDomainByRole = (email, role) => {
  const normalized = String(email || "").trim().toLowerCase();
  const [localPart = "user"] = normalized.split("@");
  if (normalized.endsWith(STUDENT_DOMAIN) || normalized.endsWith(STAFF_DOMAIN)) return normalized;
  return `${localPart}${role === "Student" ? STUDENT_DOMAIN : STAFF_DOMAIN}`;
};

const studentNumberFromEmail = (email) => String(email || "").trim().toLowerCase().split("@")[0];

const normalizeAuthDb = (incomingDb) => {
  const faculties = Array.isArray(incomingDb.faculties) && incomingDb.faculties.length
    ? incomingDb.faculties.map((faculty) => ({
        id: faculty.id,
        label: faculty.label || faculty.name || faculty.abbreviation || faculty.code || faculty.id,
        abbreviation: faculty.abbreviation || faculty.code || faculty.id,
        name: faculty.name || faculty.label || faculty.abbreviation || faculty.code || faculty.id,
        createdAt: faculty.createdAt || null,
        updatedAt: faculty.updatedAt || faculty.createdAt || null,
      }))
    : FACULTIES;

  const academicCourses = Array.isArray(incomingDb.academicCourses) && incomingDb.academicCourses.length
    ? incomingDb.academicCourses.map((course) => ({
        ...course,
        facultyId: course.facultyId || null,
        createdAt: course.createdAt || null,
        updatedAt: course.updatedAt || course.createdAt || null,
      }))
    : ACADEMIC_COURSES;

  FACULTIES = faculties;
  ACADEMIC_COURSES = academicCourses;

  const normalizedCourses = (incomingDb.courses || []).map((course) => {
    const faculty = getCourseFaculty(course);
    const normalizedYear = String(course.yearOfStudy || "").replace("YEAR ", "").toUpperCase();
    const normalizedSemester = String(course.semesterType || "").toUpperCase();
    return {
      ...course,
      faculty,
      facultyId: faculty,
      facultyName: faculty,
      academicCourseId: course.academicCourseId || null,
      yearOfStudy: normalizedYear,
      semesterType: normalizedSemester,
      weeklyHours: Math.max(1, Number.parseInt(course.weeklyHours, 10) || 1),
    };
  });

  return {
    ...incomingDb,
    faculties,
    academicCourses,
    venues: (incomingDb.venues || []).map((venue) => ({
      ...venue,
      type: normalizeVenueType(venue.type),
    })),
    courses: normalizedCourses,
    users: (incomingDb.users || []).map((user) => {
      const normalizedEmail = normalizeDomainByRole(user.email, user.role);
      const profileProofFile = user.profile?.proofFile || null;
      const profileProofUploadedAt = user.profile?.proofUploadedAt || null;
      const profileVerified = Boolean(user.profile?.verified);
      return {
        ...user,
        email: normalizedEmail,
        isVerified: user.isVerified ?? true,
        status: user.status ?? (user.role === "Student" ? (profileVerified ? "VERIFIED" : "PENDING") : "VERIFIED"),
        proofFileName: user.proofFileName ?? profileProofFile,
        proofUploadedAt: user.proofUploadedAt ?? profileProofUploadedAt,
        studentNumber: user.role === "Student" ? (user.studentNumber ?? studentNumberFromEmail(normalizedEmail)) : (user.studentNumber ?? null),
        password: isHashedPassword(user.password) ? user.password : hashPassword(user.password),
      };
    }),
    allocations: (incomingDb.allocations || []).map((allocation) => ({
      ...allocation,
      generatedBy: allocation.generatedBy || "auto",
      published: allocation.published ?? true,
    })),
  };
};

function validateEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalized) return { ok: false, error: "Email is required." };
  if (!emailRegex.test(normalized)) return { ok: false, error: "Enter a valid email address." };
  return { ok: true, email: normalized };
}

function validateDomain(email, context = "login") {
  const normalized = String(email || "").trim().toLowerCase();
  const isStudent = normalized.endsWith(STUDENT_DOMAIN);
  const isStaff = normalized.endsWith(STAFF_DOMAIN);

  if (context === "signup") {
    if (!isStudent) return { ok: false, error: `Only ${STUDENT_DOMAIN} is allowed for student signup.` };
    return { ok: true, domainType: "student" };
  }

  if (!isStudent && !isStaff) {
    return { ok: false, error: `Use ${STUDENT_DOMAIN} for students or ${STAFF_DOMAIN} for staff.` };
  }
  return { ok: true, domainType: isStudent ? "student" : "staff" };
}

function loginUser(db, email, password) {
  const emailResult = validateEmail(email);
  if (!emailResult.ok) return { ok: false, error: emailResult.error, errorCode: "EMAIL_INVALID" };

  const domainResult = validateDomain(emailResult.email, "login");
  if (!domainResult.ok) return { ok: false, error: domainResult.error, errorCode: "DOMAIN_INVALID" };

  if (!password) return { ok: false, error: "Password is required.", errorCode: "PASSWORD_REQUIRED" };

  const user = (db.users || []).find((entry) => entry.email.toLowerCase() === emailResult.email);
  if (!user) return { ok: false, error: "Account not found.", errorCode: "ACCOUNT_NOT_FOUND" };

  if (user.role === "Student" && !emailResult.email.endsWith(STUDENT_DOMAIN)) {
    return { ok: false, error: "Student accounts must use @tut4life.ac.za.", errorCode: "DOMAIN_ROLE_MISMATCH" };
  }

  if (user.role !== "Student" && !emailResult.email.endsWith(STAFF_DOMAIN)) {
    return { ok: false, error: "Staff accounts must use @tut.ac.za.", errorCode: "DOMAIN_ROLE_MISMATCH" };
  }

  if (!user.isVerified) {
    return { ok: false, error: "Please verify your email before logging in.", errorCode: "NOT_VERIFIED" };
  }

  if (!verifyPassword(password, user.password)) {
    return { ok: false, error: "Incorrect password.", errorCode: "BAD_PASSWORD" };
  }

  return { ok: true, userId: user.id, role: user.role };
}

function registerUser(db, payload) {
  const { fullName, email, password, confirmPassword } = payload;

  if (!fullName?.trim()) return { ok: false, error: "Full name is required." };

  const emailResult = validateEmail(email);
  if (!emailResult.ok) return { ok: false, error: emailResult.error };

  const domainResult = validateDomain(emailResult.email, "signup");
  if (!domainResult.ok) return { ok: false, error: domainResult.error };

  const derivedStudentNumber = studentNumberFromEmail(emailResult.email);
  const normalizedStudentNumber = String(derivedStudentNumber || "").trim();
  if (!/^\d{7,10}$/.test(normalizedStudentNumber)) return { ok: false, error: "Email must start with a 7 to 10 digit student number (for example: 222883571@tut4life.ac.za)." };

  if (!password || password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
  if (password !== confirmPassword) return { ok: false, error: "Passwords do not match." };

  if ((db.users || []).some((entry) => entry.email.toLowerCase() === emailResult.email)) {
    return { ok: false, error: "An account with this email already exists." };
  }

  const newUser = {
    id: nextId("u", db.users || []),
    name: fullName.trim(),
    email: emailResult.email,
    studentNumber: normalizedStudentNumber,
    role: "Student",
    courses: [],
    password: hashPassword(password),
    isVerified: false,
    status: "PENDING",
    proofFileName: null,
    settings: { emailNotif: true, inAppNotif: true, compact: false },
  };

  return {
    ok: true,
    db: {
      ...db,
      users: [...(db.users || []), newUser],
    },
    email: newUser.email,
  };
}

function resetPassword(db, payload) {
  const { email, password, confirmPassword } = payload;
  const emailResult = validateEmail(email);
  if (!emailResult.ok) return { ok: false, error: emailResult.error };

  const domainResult = validateDomain(emailResult.email, "login");
  if (!domainResult.ok) return { ok: false, error: domainResult.error };

  const user = (db.users || []).find((entry) => entry.email.toLowerCase() === emailResult.email);
  if (!user) return { ok: false, error: "No account found for this email." };

  if (!password || password.length < 6) return { ok: false, error: "New password must be at least 6 characters." };
  if (password !== confirmPassword) return { ok: false, error: "Passwords do not match." };

  return {
    ok: true,
    db: {
      ...db,
      users: (db.users || []).map((entry) =>
        entry.id === user.id ? { ...entry, password: hashPassword(password) } : entry
      ),
    },
  };
}

function validateAllocation(db, data, excludeId = null, options = {}) {
  const { courseId, venueId, lecturerId, date, startTime, endTime, sessionType } = data;
  const course = db.courses.find((c) => c.id === courseId);
  const venue = db.venues.find((v) => v.id === venueId);
  if (!course || !venue) return "Course or venue not found.";
  if (!date || !startTime || !endTime) return "All fields are required.";
  if (toMin(startTime) >= toMin(endTime)) return "Start time must be before end time.";
  if (toMin(startTime) < toMin("08:00") || toMin(endTime) > toMin("17:00")) return "Sessions must be between 08:00 and 17:00.";
  if (!options.skipCapacityCheck && course.groupSize > venue.capacity) return `Capacity mismatch: ${venue.name} holds ${venue.capacity}, course needs ${course.groupSize}.`;
    const practical = sessionType === "Practical" || course?.types?.practical || course?.requiresLab;
    if (practical && THEORY_VENUE_TYPES.has(venue.type)) return `${course.code} practical sessions must be allocated to a lab venue.`;
    if (!practical && !THEORY_VENUE_TYPES.has(venue.type)) return `${course.code} theory sessions must be allocated to lecture halls.`;
  const others = (db.allocations || []).filter((a) => a.id !== excludeId && a.date === date);
  if (others.find((a) => a.venueId === venueId && overlaps(a.startTime, a.endTime, startTime, endTime)))
    return `Scheduling Conflict: Venue ${venue.name} is already occupied on ${date} from ${startTime} to ${endTime}. Please choose another venue or time.`;
  if (others.find((a) => a.lecturerId === lecturerId && overlaps(a.startTime, a.endTime, startTime, endTime)))
    return `Scheduling Conflict: Lecturer ${db.users.find(u=>u.id===lecturerId)?.name || lecturerId} is already assigned to another class during this time.`;

  // Group conflict validation: prevent group attending multiple classes at same time
  const groupId = data.groupId || data.groupIds?.[0] || null;
  if (groupId) {
    if (others.find((a) => (a.groupId === groupId || (a.groupIds || []).includes(groupId)) && overlaps(a.startTime, a.endTime, startTime, endTime)))
      return `Scheduling Conflict: Group ${groupId} already has a scheduled class during this period.`;
  }

  // Module duplicate validation: same module scheduled for same group at same time
  if (groupId) {
    if (others.find((a) => a.courseId === courseId && (a.groupId === groupId || (a.groupIds || []).includes(groupId))))
      return `Duplicate Class Detected: This module already has a session for the selected group on this day.`;
  }

  // Shared session validation
  if (Array.isArray(data.groupIds) && data.groupIds.length > 0) {
    if (data.groupIds.length > 2) return 'Shared Session Conflict: Maximum of 2 groups allowed in a shared class.';
    // compute combined size
    const combined = data.groupIds.reduce((sum, gid) => {
      const g = (db.groups || []).find(x=>x.id===gid);
      if (g) return sum + (g.size || 0);
      const c = db.courses.find(x=>x.id===gid);
      return sum + (c?.groupSize || 0);
    }, 0);
    if (!options.skipCapacityCheck && combined > venue.capacity) return 'Shared Session Conflict: Combined group size exceeds venue capacity or one of the selected groups is already occupied.';
    // ensure availability for both groups
    for (const gid of data.groupIds) {
      if (others.find((a) => (a.groupId === gid || (a.groupIds || []).includes(gid)) && overlaps(a.startTime, a.endTime, startTime, endTime)))
        return 'Shared Session Conflict: Combined group size exceeds venue capacity or one of the selected groups is already occupied.';
    }
  }
  return "";
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg, type, onDone, duration = 3000 }) {
  useEffect(() => { const t = setTimeout(onDone, duration); return () => clearTimeout(t); }, [onDone, duration]);
  return <div className={`toast ${type}`}>{msg}</div>;
}

// ─── Student Profile Dropdown Tab ────────────────────────────────────────────
function StudentProfileModal({ user, onClose }) {
  const rawPoRText = String(user.profile?.rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const porLines = rawPoRText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const cleanValue = (value) => {
    const cleaned = String(value || "")
      .replace(/^[\s:\-–—]+/, "")
      .replace(/[\s]+$/g, "")
      .trim();
    return !cleaned || cleaned === "-" || cleaned.toLowerCase() === "n/a" ? "-" : cleaned;
  };

  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const findField = (labels) => {
    if (!porLines.length) return "-";
    for (let i = 0; i < porLines.length; i += 1) {
      for (const label of labels) {
        const labelPattern = new RegExp(`^${escapeRegex(label)}\\s*[:\-–—]?\\s*(.*)$`, "i");
        const match = porLines[i].match(labelPattern);
        if (!match) continue;
        const inlineValue = cleanValue(match[1]);
        if (inlineValue !== "-") return inlineValue;
        const nextLineValue = cleanValue(porLines[i + 1] || "");
        if (nextLineValue !== "-") return nextLineValue;
      }
    }
    return "-";
  };

  const cleanQualification = (value) => {
    const text = cleanValue(value);
    if (text === "-") return "-";

    const cleaned = text
      .replace(/\s+and\s+subjects?\.?$/i, "")
      .replace(/\s+and\s+subject\.?$/i, "")
      .replace(/\s+subjects?\.?$/i, "")
      .replace(/\s+and\s+$/i, "")
      .trim();

    return /^and$/i.test(cleaned) || !cleaned ? "-" : cleaned;
  };

  const qualificationFromRawText = () => {
    const inline = rawPoRText.match(/Qualification\s*[:\-–—]?\s*([^\n]+)/i);
    const inlineValue = cleanQualification(inline?.[1] || "-");
    if (inlineValue !== "-") return inlineValue;

    const diplomaCodeMatch = rawPoRText.match(/\b([A-Z0-9]{4,}\s+Dip\s*\([^)]+\)(?:\s*\([^)]+\))?)/i);
    if (diplomaCodeMatch?.[1]) return cleanQualification(diplomaCodeMatch[1]);

    const diplomaWordsMatch = rawPoRText.match(/\b(Diploma\s+in\s+[^\n]+?)(?:\.|$)/i);
    if (diplomaWordsMatch?.[1]) return cleanQualification(diplomaWordsMatch[1]);

    return "-";
  };

  const cleanRegistration = (value) => {
    const text = cleanValue(value);
    if (text === "-") return "-";

    return text
      .replace(/\s+and\s+registration\s+type\s*[:\-–—]?.*$/i, "")
      .replace(/\s+registration\s+type\s*[:\-–—]?.*$/i, "")
      .replace(/\s+and\s+campus\s*[:\-–—]?.*$/i, "")
      .replace(/\s+and\s+$/i, "")
      .trim();
  };

  const parseCombinedCampusRegistration = (value) => {
    const text = cleanValue(value);
    if (text === "-") return { campus: "-", registrationType: "-" };

    const normalized = text
      .replace(/^and\s+registration\s+type\s*[:\-–—]?\s*/i, "")
      .replace(/^campus\s+and\s+registration\s+type\s*[:\-–—]?\s*/i, "")
      .trim();

    const registrationMatch = normalized.match(/(FULL\s*TIME|PART\s*TIME)\s*$/i);
    const registrationType = cleanRegistration(registrationMatch?.[1] || "-");

    const leftSide = normalized.split(/\s*-\s*/)[0] || normalized;
    const campus = cleanValue(
      leftSide
        .replace(/^and\s+/i, "")
        .replace(/^[A-Z]\d+\s+/i, "")
        .replace(/^registration\s+type\s*[:\-–—]?\s*/i, "")
    ) || "-";

    return { campus, registrationType };
  };

  const combinedCampusRegistrationFromPoR = (() => {
    const match = rawPoRText.match(/Campus\s+and\s+Registration\s+Type\s*[:\-–—]?\s*([^\n]+)/i);
    return cleanValue(match?.[1] || "-");
  })();

  const parsedCombinedFromPoR = parseCombinedCampusRegistration(combinedCampusRegistrationFromPoR);

  const registrationFromCombined = (() => {
    return parsedCombinedFromPoR.registrationType;
  })();

  const studentNumberFromPoR = (() => {
    const byLabel = findField(["Student Number", "Student No", "Student No."]);
    if (byLabel !== "-") return byLabel;
    const match = rawPoRText.match(/\b\d{7,10}\b/);
    return match?.[0] || "-";
  })();

  const qualification = (() => {
    const byLabel = cleanQualification(findField(["Qualification", "Programme", "Program", "Course"]));
    if (byLabel !== "-") return byLabel;
    return qualificationFromRawText();
  })();
  const registrationPeriod = (() => {
    const byLabel = findField(["Registration Period", "Academic Period", "Period", "Semester"]);
    if (byLabel !== "-") return cleanRegistration(byLabel);
    const registrationType = findField(["Registration Type"]);
    if (registrationType !== "-") return cleanRegistration(registrationType);
    if (registrationFromCombined !== "-") return registrationFromCombined;
    const match = rawPoRText.match(/(Semester\s*[12][^\n]*20\d{2}|Semester\s*[12]|Year\s*20\d{2})/i);
    return cleanRegistration(match?.[1] || "-");
  })();
  const campus = (() => {
    const byLabel = findField(["Campus", "Study Campus", "Location"]);
    if (byLabel !== "-") return byLabel;
    if (combinedCampusRegistrationFromPoR !== "-") return parsedCombinedFromPoR.campus;
    const knownCampus = rawPoRText.match(/\b(Emalahleni|Pretoria|Soshanguve|Polokwane|Mbombela|Ga-Rankuwa|Arcadia|eMalahleni)\b/i);
    return cleanValue(knownCampus?.[1] || "-");
  })();
  const studentNumber = cleanValue(studentNumberFromPoR) !== "-" ? cleanValue(studentNumberFromPoR) : (user.email.split("@")[0] || "-");

  // Prefer saved profile fields from backend when available
  const profileQualification = cleanQualification(user.profile?.qualification || "-")
  const prefQualification = profileQualification !== "-" ? profileQualification : cleanQualification(qualification)
  const prefRegistration = cleanRegistration(user.profile?.registrationPeriod || registrationPeriod)
  const prefCampusRaw = cleanValue(user.profile?.campus || campus)
  const prefCampus = (() => {
    const parsed = parseCombinedCampusRegistration(prefCampusRaw)
    return parsed.campus || "-"
  })();

  return (
    <div className="profile-dropdown" onClick={(e) => e.stopPropagation()}>
      <div className="profile-dropdown-header">
        <div className="profile-dropdown-header-left">
          <div className="profile-dropdown-avatar">{user.name.split(' ').map(n => n[0]).join('')}</div>
          <div className="profile-dropdown-info">
            <h4>{user.name}</h4>
            <p>{user.profile?.verified ? 'Active account' : 'Pending'}</p>
          </div>
        </div>
        <button style={{background:'none', border:'none', color:'white', cursor:'pointer', fontSize:'1.2rem', display:'inline-flex', alignItems:'center', justifyContent:'center'}} aria-label="Close profile" onClick={onClose}><SystemIcon name="x" size={16} /></button>
      </div>
      <div className="profile-dropdown-body">
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Full Name</div><div className="profile-dropdown-value">{user.name}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Student #</div><div className="profile-dropdown-value">{studentNumber}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Qualification</div><div className="profile-dropdown-value">{prefQualification || '-'}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Registration Type</div><div className="profile-dropdown-value">{prefRegistration || '-'}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Campus</div><div className="profile-dropdown-value">{prefCampus || '-'}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Email</div><div className="profile-dropdown-value">{user.email}</div></div>
      </div>
    </div>
  );
}

// ─── Generic User Profile Dropdown (Admin / Scheduler / Lecturer) ───────────
function UserProfileModal({ user, onClose }) {
  return (
    <div className="profile-dropdown" onClick={(e) => e.stopPropagation()}>
      <div className="profile-dropdown-header">
        <div className="profile-dropdown-header-left">
          <div className="profile-dropdown-avatar">{user.name.split(' ').map(n => n[0]).join('')}</div>
          <div className="profile-dropdown-info">
            <h4>{user.name}</h4>
            <p>{user.role}</p>
          </div>
        </div>
        <button style={{background:'none', border:'none', color:'white', cursor:'pointer', fontSize:'1.2rem', display:'inline-flex', alignItems:'center', justifyContent:'center'}} aria-label="Close profile" onClick={onClose}><SystemIcon name="x" size={16} /></button>
      </div>
      <div className="profile-dropdown-body">
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Full Name</div><div className="profile-dropdown-value">{user.name}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Role</div><div className="profile-dropdown-value">{user.role}</div></div>
        <div className="profile-dropdown-row"><div className="profile-dropdown-label">Email</div><div className="profile-dropdown-value">{user.email}</div></div>
      </div>
    </div>
  );
}

// ─── Login ────────────────────────────────────────────────────────────────────
function Login({ db, setDb, onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState(localStorage.getItem("labsyncRememberedEmail") || localStorage.getItem("labconnectRememberedEmail") || "");
  const [pass, setPass] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(localStorage.getItem("labsyncRememberedEmail") || localStorage.getItem("labconnectRememberedEmail")));
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const [signupForm, setSignupForm] = useState({ fullName: "", email: "", password: "", confirmPassword: "" });
    const [verificationEmail, setVerificationEmail] = useState(null);
    const [verificationMode, setVerificationMode] = useState("pending");
  const [verificationTokenInput, setVerificationTokenInput] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");

  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const clearMessages = () => {
    setErr("");
    setInfo("");
  };

  const handleLogin = async () => {
    clearMessages();
    if (attemptsLeft <= 0) {
      setErr("Too many failed attempts. Use Forgot Password or refresh to try again.");
      return;
    }

    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 550));

    const result = loginUser(db, email, pass);
    if (!result.ok) {
      if (result.errorCode === "BAD_PASSWORD" || result.errorCode === "ACCOUNT_NOT_FOUND") {
        setAttemptsLeft((current) => Math.max(0, current - 1));
      }
      setErr(result.error);
      setLoading(false);
      return;
    }

    if (rememberMe) {
      localStorage.setItem("labsyncRememberedEmail", email.trim().toLowerCase());
      localStorage.removeItem("labconnectRememberedEmail");
    } else {
      localStorage.removeItem("labsyncRememberedEmail");
      localStorage.removeItem("labconnectRememberedEmail");
    }

    onLogin(result.userId);
  };

  const handleRegister = async () => {
    clearMessages();
    const result = registerUser(db, signupForm);
    if (!result.ok) {
      setErr(result.error);
      return;
    }

    try {
      // Call backend API to register user and send welcome email
      const response = await fetch(`${API_BASE}/api/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: signupForm.fullName,
          email: signupForm.email,
          password: signupForm.password
        })
      });

      const data = await response.json();
      if (response.status === 403) {
        setErr(data.error);
        setVerificationEmail(email.trim());
        setVerificationMode("not-verified");
        return;
      }
      if (!response.ok) {
        setErr(data.error || 'Signup failed');
        return;
      }

      setDb(result.db);
      setPendingVerificationEmail(result.email);
      setVerificationEmail(result.email);
      setVerificationMode("pending");
      setInfo("Check your email for verification link. Once verified, you can log in.");
      setSignupForm({ fullName: "", email: "", password: "", confirmPassword: "" });
    } catch (error) {
      setErr('Network error: ' + error.message);
    }
  };

  const handleVerifyEmail = () => {
    if (!pendingVerificationEmail) return;
    setDb((currentDb) => ({
      ...currentDb,
      users: currentDb.users.map((entry) =>
        entry.email.toLowerCase() === pendingVerificationEmail.toLowerCase()
          ? { ...entry, isVerified: true }
          : entry
      ),
    }));
    setInfo("Email verified. You can now log in.");
    setErr("");
    setEmail(pendingVerificationEmail);
    setPendingVerificationEmail("");
    setMode("login");
  };

  const handleSubmitVerificationToken = async () => {
    clearMessages();

    const token = verificationTokenInput.trim();
    if (!token) {
      setErr("Enter the verification code from your email.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Verification failed");
      }

      const verifiedEmail = (payload.email || pendingVerificationEmail || "").trim();
      if (verifiedEmail) {
        setDb((currentDb) => ({
          ...currentDb,
          users: currentDb.users.map((entry) =>
            entry.email.toLowerCase() === verifiedEmail.toLowerCase()
              ? { ...entry, isVerified: true }
              : entry
          ),
        }));
      }

      setInfo(payload.message || "Email verified. You can now log in.");
      setErr("");
      setEmail(verifiedEmail || pendingVerificationEmail);
      setVerificationEmail(null);
      setVerificationTokenInput("");
      setPendingVerificationEmail("");
      setMode("login");
    } catch (error) {
      setErr(error.message || "Unable to verify email");
    }
  };

  const handleSendResetEmail = () => {
    clearMessages();
    const emailResult = validateEmail(resetEmail);
    if (!emailResult.ok) {
      setErr(emailResult.error);
      return;
    }
    const domainResult = validateDomain(emailResult.email, "login");
    if (!domainResult.ok) {
      setErr(domainResult.error);
      return;
    }
    const exists = db.users.some((entry) => entry.email.toLowerCase() === emailResult.email);
    if (!exists) {
      setErr("No account found for this email.");
      return;
    }
    setResetSent(true);
    setInfo("Password reset email sent (simulated). You can now set a new password.");
  };

  const handleResetPassword = () => {
    clearMessages();
    const result = resetPassword(db, {
      email: resetEmail,
      password: newPassword,
      confirmPassword: confirmNewPassword,
    });
    if (!result.ok) {
      setErr(result.error);
      return;
    }

    setDb(result.db);
    setInfo("Password updated successfully. Please log in.");
    setMode("login");
    setPass("");
    setEmail(resetEmail.trim().toLowerCase());
    setResetSent(false);
    setResetEmail("");
    setNewPassword("");
    setConfirmNewPassword("");
  };

  return (
    <div className="login-wrap">
      <div className="login-hero">
        <div className="hero-top">
          <div className="hero-logo">
            <img className="hero-logo-icon" src={labSyncLogo} alt="LabSync logo" />
            LabSync
          </div>
        </div>
        <div className="hero-middle">
          <div className="hero-eyebrow">Campus Resource Management Platform</div>
          <div className="hero-tagline">Smart scheduling for <em>modern</em> institutions</div>
          <div className="hero-sub">
            LabSync streamlines venue allocation, timetable management, and cross-departmental coordination — giving every role the tools they need to work efficiently.
          </div>
          <div className="hero-features">
            {[
              { icon: "calendar", title: "Intelligent Scheduling", desc: "Conflict-free allocations with real-time validation" },
              { icon: "home", title: "Venue Management", desc: "Labs and halls in one system" },
              { icon: "users", title: "Role-Based Access", desc: "Tailored dashboards for Admins, Schedulers, Lecturers & Students" },
              { icon: "bell", title: "Instant Notifications", desc: "Stay informed with live in-app alerts" },
            ].map((f) => (
              <div key={f.title} className="hero-feature">
                <div className="hero-feature-icon"><SystemIcon name={f.icon} size={24} /></div>
                <div className="hero-feature-text">
                  <strong>{f.title}</strong>
                  <span>{f.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="hero-bottom">
          <p><strong>Authorised access only.</strong> This system is intended for registered staff and students. All activity is logged and monitored in accordance with institutional policy.</p>
        </div>
      </div>
      <div className="login-form-side">
        <div className="login-card">
          <h2>{mode === "signup" ? "Create Student Account" : mode === "forgot" ? "Reset Password" : "Sign In"}</h2>
          <div className="sub">
            {mode === "signup"
              ? "Student registration is only available for @tut4life.ac.za accounts."
              : mode === "forgot"
                ? "Enter your email and set a new password after reset email simulation."
                : "Use your institutional email and password."}
          </div>

          {info && <div className="info-msg">{info}</div>}

          {err && <div className="err-msg">{err}</div>}

          {verificationEmail ? (
            <div style={{ textAlign: "center", padding: "2rem 0" }}>
              <div style={{ fontSize: "3rem", marginBottom: "1rem", color: "var(--blue)" }}><SystemIcon name="mail" size={48} /></div>
              <h3 style={{ marginBottom: ".5rem" }}>Verify Your Email</h3>
              <p style={{ color: "var(--muted)", marginBottom: "1.5rem" }}>We sent a verification link to <strong>{verificationEmail}</strong></p>
              {verificationMode === "pending" && (
                <p style={{ color: "var(--muted)", fontSize: ".9rem", marginBottom: "1.5rem" }}>Click the link in your email to verify your account. Once verified, you can log in here.</p>
              )}
              {verificationMode === "not-verified" && (
                <p style={{ color: "#ef4444", fontSize: ".9rem", marginBottom: "1.5rem" }}>Your email hasn't been verified yet. Please check your email and click the verification link.</p>
              )}
              <div className="field" style={{ textAlign: "left" }}>
                <label>Verification Code</label>
                <input
                  value={verificationTokenInput}
                  onChange={(e) => setVerificationTokenInput(e.target.value)}
                  type="text"
                  placeholder="Paste the code from your email"
                />
              </div>
              <button className="btn-primary" onClick={handleSubmitVerificationToken} style={{ marginBottom: ".75rem" }}>
                Verify with Code
              </button>
              <div style={{ fontSize: ".85rem", color: "var(--muted)", marginBottom: "1rem" }}>If the email link is blocked, paste the code from the email here.</div>
              <button className="btn-primary" onClick={() => { setVerificationEmail(null); setMode("login"); clearMessages(); }}>Back to Login</button>
            </div>
          ) : (
            <>

          {mode === "login" && (
            <>
              <div className="field">
                <label>Email</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="name@tut.ac.za" />
              </div>
              <div className="field">
                <label>Password</label>
                <div className="password-wrap">
                  <input
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter password"
                    onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  />
                  <button type="button" className="toggle-pass" onClick={() => setShowPassword((s) => !s)}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <div className="remember-row">
                <label>
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  Remember Me
                </label>
                <span style={{ fontSize: ".8rem", color: "var(--muted)" }}>Attempts left: {attemptsLeft}</span>
              </div>
              <button className="btn-primary" onClick={handleLogin} disabled={loading}>
                {loading && <span className="spinner" />}
                {loading ? "Signing In..." : "Login"}
              </button>
              <div className="auth-links">
                <button className="auth-link" onClick={() => { clearMessages(); setMode("forgot"); }}>Forgot Password?</button>
                <button className="auth-link" onClick={() => { clearMessages(); setMode("signup"); }}>Sign Up</button>
                <span style={{ fontSize: ".8rem", color: "var(--muted)", display: "block", marginTop: ".8rem" }}>Staff accounts are created by administrators. Students can sign up using the form below.</span>
              </div>
            </>
          )}

          {mode === "signup" && (
            <>
              <div className="info-msg" style={{ marginBottom: "1rem", fontSize: ".9rem", backgroundColor: "rgba(59, 130, 246, 0.08)", borderLeft: "3px solid var(--sky)" }}>Student registration is only available for @tut4life.ac.za accounts. Staff accounts are created by administrators.</div>
              <div className="field"><label>Full Name</label><input value={signupForm.fullName} onChange={(e) => setSignupForm((s) => ({ ...s, fullName: e.target.value }))} type="text" /></div>
              <div className="field"><label>Email</label><input value={signupForm.email} onChange={(e) => setSignupForm((s) => ({ ...s, email: e.target.value }))} type="email" /></div>
              <div className="field">
                <label>Password</label>
                <div className="password-wrap">
                  <input value={signupForm.password} onChange={(e) => setSignupForm((s) => ({ ...s, password: e.target.value }))} type={showPassword ? "text" : "password"} />
                  <button type="button" className="toggle-pass" onClick={() => setShowPassword((s) => !s)}>{showPassword ? "Hide" : "Show"}</button>
                </div>
              </div>
              <div className="field"><label>Confirm Password</label><input value={signupForm.confirmPassword} onChange={(e) => setSignupForm((s) => ({ ...s, confirmPassword: e.target.value }))} type="password" /></div>
              <button className="btn-primary" onClick={handleRegister}>Create Account</button>
              {pendingVerificationEmail && <button className="btn btn-outline" style={{ width: "100%", marginTop: ".7rem" }} onClick={handleVerifyEmail}>Simulate Email Verification</button>}
              <div className="auth-links">
                <button className="auth-link" onClick={() => { clearMessages(); setMode("login"); }}>Back to Login</button>
              </div>
            </>
          )}

          {mode === "forgot" && (
            <>
              <div className="field"><label>Email</label><input value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} type="email" placeholder="name@tut.ac.za" /></div>
              {!resetSent && <button className="btn-primary" onClick={handleSendResetEmail}>Send Reset Email</button>}
              {resetSent && (
                <>
                  <div className="field">
                    <label>New Password</label>
                    <div className="password-wrap">
                      <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type={showPassword ? "text" : "password"} />
                      <button type="button" className="toggle-pass" onClick={() => setShowPassword((s) => !s)}>{showPassword ? "Hide" : "Show"}</button>
                    </div>
                  </div>
                  <div className="field"><label>Confirm New Password</label><input value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} type="password" /></div>
                  <button className="btn-primary" onClick={handleResetPassword}>Update Password</button>
                </>
              )}
              <div className="auth-links">
                <button className="auth-link" onClick={() => { clearMessages(); setMode("login"); setResetSent(false); }}>Back to Login</button>
              </div>
            </>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({ user, tab, setTab, onLogout, unread, sidebarCollapsed, setSidebarCollapsed, isMobileNavOpen }) {
  const tabs = roleTabs[user.role] || [];
  const isCompact = !isMobileNavOpen && sidebarCollapsed;
  return (
    <aside className="sidebar" style={{ width: isCompact ? "80px" : "280px", transition: "width 0.3s ease" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem .8rem", marginBottom: ".5rem" }}>
        <div className="sidebar-logo" style={{ display: isCompact ? "none" : "flex", alignItems: "center", gap: ".5rem", whiteSpace: "nowrap" }}>
          <img src={labSyncLogo} alt="LabSync logo" style={{ width: "24px", height: "24px" }} /> LabSync
        </div>
        <button className="sidebar-toggle-btn" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", width: "1.5rem", height: "1.5rem" }} title={isCompact ? "Expand sidebar" : "Collapse sidebar"}><SystemIcon name="menu" size={18} /></button>
      </div>
      <div className="sidebar-user" style={{ display: isCompact ? "none" : "block" }}>
        <div className="name">{user.name}</div>
        <div className="role-tag">{user.role}</div>
      </div>
      <nav className="sidebar-nav">
        {tabs.map((t) => (
          <div key={t} className={`nav-item ${tab === t ? "active" : ""}`} onClick={() => setTab(t)} title={isCompact ? tabMeta[t]?.label : ""}>
            <span className="nav-icon"><SystemIcon name={tabMeta[t]?.icon} size={18} /></span>
            {!isCompact && (
              <>
                {tabMeta[t]?.label}
                {t === "notifications" && unread > 0 && <span style={{ marginLeft: "auto", background: "#e11d48", color: "white", borderRadius: "999px", fontSize: ".68rem", padding: ".1rem .45rem", fontWeight: 700 }}>{unread}</span>}
              </>
            )}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button className="logout-btn" onClick={onLogout} title={isCompact ? "Sign Out" : ""}>{!isCompact ? <><SystemIcon name="logout" size={16} /> Sign Out</> : <SystemIcon name="logout" size={16} />}</button>
      </div>
    </aside>
  );
}

// ─── Overview Views ───────────────────────────────────────────────────────────
function AdminOverview({ db }) {
  const labs = db.venues.filter((v) => !THEORY_VENUE_TYPES.has(v.type)).length;
  const lecturers = db.users.filter((u) => u.role === "Lecturer").length;
  const students = db.users.filter((u) => u.role === "Student").length;
  return (
    <>
      <div className="panel role-hero"><h3>Admin Dashboard</h3><p>Full system oversight — venues, users, courses, and reporting.</p></div>
      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-label">Total Venues</div><div className="kpi-value">{db.venues.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Labs</div><div className="kpi-value ok">{labs}</div></div>
        <div className="kpi-card"><div className="kpi-label">Lecturers</div><div className="kpi-value">{lecturers}</div></div>
        <div className="kpi-card"><div className="kpi-label">Students</div><div className="kpi-value">{students}</div></div>
      </div>
      <div className="dash-grid">
        <div className="panel"><h3>Recent Modules</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Code</th><th>Module Name</th><th>Faculty</th></tr></thead>
            <tbody>{db.courses.slice(-4).reverse().map((course) => (
              <tr key={course.id}><td><span className="badge badge-blue">{course.code}</span></td><td>{course.name}</td><td>{course.facultyName || "—"}</td></tr>
            )) || null}{db.courses.length === 0 && <tr><td colSpan={3} style={{ color: "var(--muted)", fontStyle: "italic" }}>No modules yet.</td></tr>}</tbody>
          </table></div>
        </div>
        <div className="panel"><h3>Venue Summary</h3>
          {db.venues.map((v) => {
            const label = v.labType || v.type || "General";
            return (
              <div key={v.id} className="util-stat">
                <div className="util-label"><span>{v.name}</span><span style={{ color: "var(--muted)" }}>{label}</span></div>
                <div className="util-bar-wrap"><div className="util-bar-fill" style={{ width: `${Math.min(100, Math.max(20, (v.capacity || 1) * 2))}%` }} /></div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function SchedulerOverview({ db, setTab, onConflictRedirect }) {
  const allocations = getAutoAllocations(db);
  const conflictPairs = useMemo(() => getConflictPairs(db), [db]);
  const conflicts = conflictPairs.length;
  const conflictAllocationIds = useMemo(
    () => Array.from(new Set(conflictPairs.flatMap((pair) => pair.allocationIds))),
    [conflictPairs]
  );
  const pending = db.notifications.filter((n) => n.toRole === "Scheduler").length;
  return (
    <>
      <div className="panel role-hero" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div><h3>Scheduler Dashboard</h3><p>Timetable planning, conflict resolution, and faculty timetable control.</p></div>
      </div>
      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-label">Venues</div><div className="kpi-value">{db.venues.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Timetable Sessions</div><div className="kpi-value">{allocations.length}</div></div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Requests</div>
          <button
            type="button"
            className="kpi-value warn"
            style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
            onClick={() => setTab("room-requests")}
            title="Open room requests"
          >
            {pending}
          </button>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Conflicts</div>
          <button
            type="button"
            className="kpi-value warn"
            style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
            onClick={() => {
              if (conflicts > 0) {
                onConflictRedirect(conflictAllocationIds);
              } else {
                setTab("allocations");
              }
            }}
            title={conflicts > 0 ? "Open conflicting allocations" : "Open allocations"}
          >
            {conflicts}
          </button>
        </div>
      </div>
    </>
  );
}

function LecturerOverview({ db, user, setTab }) {
  const sessions = getAutoAllocations(db).filter((a) => a.lecturerId === user.id);
  const myCourses = db.courses.filter((c) => userHasCourse(user, c));
  return (
    <>
      <div className="panel role-hero"><h3>Lecturer Dashboard</h3><p>Teaching schedule, modules, and room requests.</p></div>
      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-label">Assigned Modules</div><div className="kpi-value">{myCourses.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Scheduled Sessions</div><div className="kpi-value">{sessions.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Students</div><div className="kpi-value">{db.users.filter((u) => u.role === "Student").length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Compliance</div><div className="kpi-value ok">100%</div></div>
      </div>
      <div className="panel"><h3>My Modules</h3>
        <div className="module-grid">
          {myCourses.map((c) => (
            <div key={c.id} className="module-card">
              <strong>{c.code}</strong><p>{c.name}</p>
              <span className={`badge ${c.requiresLab ? "badge-teal" : "badge-blue"}`}>{c.requiresLab ? "Lab Module" : "Lecture Module"}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const DAILY_QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Education is the most powerful weapon which you can use to change the world.", author: "Nelson Mandela" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Learning is not attained by chance; it must be sought for with ardor and attended to with diligence.", author: "Abigail Adams" },
  { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never came from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "Strive for progress, not perfection.", author: "Unknown" },
  { text: "Small steps every day lead to big results over time.", author: "Unknown" },
  { text: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Unknown" },
  { text: "Do something today that your future self will thank you for.", author: "Sean Patrick Flanery" },
  { text: "Your only limit is your mind.", author: "Unknown" },
  { text: "Opportunities don't happen. You create them.", author: "Chris Grosser" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "Unknown" },
  { text: "A person who never made a mistake never tried anything new.", author: "Albert Einstein" },
  { text: "Success usually comes to those who are too busy to be looking for it.", author: "Henry David Thoreau" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "You are braver than you believe, stronger than you seem, and smarter than you think.", author: "A.A. Milne" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { text: "Everything you've ever wanted is on the other side of fear.", author: "George Addair" },
  { text: "Hardships often prepare ordinary people for an extraordinary destiny.", author: "C.S. Lewis" },
  { text: "Be so good they can't ignore you.", author: "Steve Martin" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
];

function StudentOverview({ db, user }) {
  const myCourses = db.courses.filter((c) => userHasCourse(user, c));

  // Pick a quote based on day-of-year so it changes daily but is consistent within the day
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const quote = DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];

  // Today's sessions
  const todayName = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date().getDay()];
  const todayAllocs = getAutoAllocations(db).filter((a) => {
    const d = new Date(a.date + "T00:00:00");
    return ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()] === todayName
      && myCourses.some((c) => c.id === a.courseId);
  });

  return (
    <>
      {/* Welcome hero */}
      <div className="panel role-hero" style={{ position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 80% 50%, rgba(99,179,237,0.18) 0%, transparent 60%)", pointerEvents: "none" }} />
        <h3 style={{ position: "relative", display: "flex", alignItems: "center", gap: ".5rem" }}>
          <SystemIcon name="sparkles" size={18} />
          <span>Welcome back, {user.name.split(" ")[0]}!</span>
        </h3>
        <p style={{ position: "relative" }}>Here's your day at a glance — make it count.</p>
      </div>

      {/* Daily quote card */}
      <div style={{
        background: "linear-gradient(135deg, #0f2850 0%, #1353c8 60%, #2563eb 100%)",
        border: "none", borderRadius: 16, padding: "1.8rem 2rem",
        boxShadow: "0 8px 32px rgba(19,83,200,.28)", marginBottom: "1.2rem",
        position: "relative", overflow: "hidden",
      }}>
        {/* decorative quote mark */}
        <div style={{ position: "absolute", top: -10, left: 16, fontSize: "8rem", lineHeight: 1, color: "rgba(255,255,255,.07)", fontFamily: "Georgia, serif", userSelect: "none" }}>"</div>
        <div style={{ position: "absolute", bottom: -30, right: 20, fontSize: "8rem", lineHeight: 1, color: "rgba(255,255,255,.07)", fontFamily: "Georgia, serif", userSelect: "none" }}>"</div>

        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: ".5rem", marginBottom: "1rem" }}>
            <span style={{ fontSize: ".7rem", fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "rgba(255,255,255,.55)", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.15)", borderRadius: "999px", padding: ".2rem .75rem", display: "inline-flex", alignItems: "center", gap: ".4rem" }}>
              <SystemIcon name="sparkles" size={12} style={{ color: "rgba(255,255,255,.75)" }} />
              Quote of the Day
            </span>
          </div>
          <p style={{ fontSize: "clamp(1rem, 2.2vw, 1.3rem)", fontFamily: "'DM Serif Display', serif", fontStyle: "italic", color: "white", lineHeight: 1.55, marginBottom: "1rem", maxWidth: "55ch" }}>
            "{quote.text}"
          </p>
          <p style={{ fontSize: ".82rem", color: "rgba(255,255,255,.6)", fontWeight: 500 }}>— {quote.author}</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="kpi-grid" style={{ marginBottom: "1.2rem" }}>
        <div className="kpi-card"><div className="kpi-label">My Courses</div><div className="kpi-value">{myCourses.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Today's Sessions</div><div className="kpi-value ok">{todayAllocs.length || "—"}</div></div>
        <div className="kpi-card"><div className="kpi-label">Week Day</div><div className="kpi-value" style={{ fontSize: "1.4rem" }}>{todayName.slice(0, 3)}</div></div>
        <div className="kpi-card"><div className="kpi-label">Campus</div><div className="kpi-value" style={{ fontSize: "1.3rem" }}><SystemIcon name="academic" size={28} /></div></div>
      </div>

      {/* Today's sessions or nudge */}
      <div className="panel">
        <h3>Today — {todayName}</h3>
        {todayAllocs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "1.5rem 1rem", color: "var(--muted)" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: ".5rem", color: "var(--blue)" }}><SystemIcon name="coffee" size={40} /></div>
            <div style={{ fontWeight: 600, marginBottom: ".25rem" }}>No scheduled sessions today.</div>
            <div style={{ fontSize: ".85rem" }}>Use the time to review your notes or get ahead on assignments!</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: ".7rem" }}>
            {todayAllocs.map((a) => {
              const c = myCourses.find((x) => x.id === a.courseId);
              const v = db.venues.find((x) => x.id === a.venueId);
              const col = SESSION_COLORS[myCourses.indexOf(c) % SESSION_COLORS.length];
              return (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "1rem", background: col.bg, border: `1.5px solid ${col.border}`, borderLeft: `5px solid ${col.border}`, borderRadius: 12, padding: ".8rem 1.1rem" }}>
                  <div style={{ textAlign: "center", minWidth: 52 }}>
                    <div style={{ fontSize: ".75rem", fontWeight: 700, color: col.text }}>{a.startTime}</div>
                    <div style={{ fontSize: ".68rem", color: "var(--muted)" }}>{a.endTime}</div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: col.text, fontSize: ".88rem" }}>{c?.code}</div>
                    <div style={{ fontSize: ".84rem", color: "var(--ink)" }}>{c?.name}</div>
                    {v && <div style={{ fontSize: ".76rem", color: "var(--muted)", marginTop: ".15rem", display: "flex", alignItems: "center", gap: ".3rem" }}><SystemIcon name="location" size={12} /> {v.name}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ─── Venues Tab ───────────────────────────────────────────────────────────────
function VenuesTab({ db, setDb, toast }) {
  const [form, setForm] = useState({ name: "", capacity: "", type: LAB_TYPES[0].label, faculties: [], hasProjector: false, hasSmartScreen: false });
  const [editing, setEditing] = useState(null);

  const save = async () => {
    if (!form.name || !form.capacity || form.faculties.length === 0) { toast("Fill all fields. At least one faculty must be selected.", "error"); return; }
    try {
      if (editing) {
        const res = await fetch(`${API_BASE}/api/admin/venues/${editing}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.name, capacity: Number(form.capacity), type: form.type, hasComputers: !!(form.hasProjector || form.hasSmartScreen) }) })
        const payload = await res.json()
        if (!res.ok) throw new Error(payload.error || 'Failed to update venue')
        setDb((d) => ({ ...d, venues: d.venues.map((v) => v.id === editing ? { ...v, ...payload.venue } : v) }))
        toast('Venue updated.', 'success')
        setEditing(null)
      } else {
        const res = await fetch(`${API_BASE}/api/admin/venues`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.name, capacity: Number(form.capacity), type: form.type, hasComputers: !!(form.hasProjector || form.hasSmartScreen), faculties: form.faculties }) })
        const payload = await res.json()
        if (!res.ok) throw new Error(payload.error || 'Failed to add venue')
        setDb((d) => ({ ...d, venues: [...d.venues, payload.venue] }))
        toast('Venue added.', 'success')
      }
      setForm({ name: '', capacity: '', type: LAB_TYPES[0].label, faculties: [], hasProjector: false, hasSmartScreen: false })
    } catch (err) {
      toast(err.message || 'Save failed', 'error')
    }
  };

  const del = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/venues/${id}`, { method: 'DELETE' })
      const payload = await res.json()
      if (!res.ok) throw new Error(payload.error || 'Failed to delete venue')
      setDb((d) => ({ ...d, venues: d.venues.filter((v) => v.id !== id), allocations: d.allocations.filter((a) => a.venueId !== id) }))
      toast('Venue removed (and associated timetable sessions deleted).', 'success')
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  };

  const edit = (v) => { setEditing(v.id); setForm({ name: v.name, capacity: String(v.capacity), type: v.type, faculties: v.faculties || [], hasProjector: v.hasProjector ?? (v.type === "Lecture Hall"), hasSmartScreen: v.hasSmartScreen ?? false }); };

  return (
    <>
      <div className="panel">
        <div className="panel-row"><h3>{editing ? "Edit Venue" : "Add Venue"}</h3>{editing && <button className="btn btn-outline btn-sm" onClick={() => { setEditing(null); setForm({ name: "", capacity: "", type: LAB_TYPES[0].label, faculties: [], hasProjector: false, hasSmartScreen: false }); }}>Cancel</button>}</div>
        <div className="form-grid">
          <input placeholder="Venue name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <input type="number" placeholder="Capacity" value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} />
          <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
            {LAB_TYPES.map((labType) => (
              <option key={labType.id} value={labType.label}>{labType.label}</option>
            ))}
          </select>

          <div style={{ display: "flex", flexDirection: "column", gap: ".4rem" }}>
            <div style={{ fontSize: ".78rem", fontWeight: 700 }}>Assigned Faculties</div>
            {FACULTIES.map((fac) => (
              <label key={fac.id} style={{ display: "flex", alignItems: "center", gap: ".4rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={form.faculties.includes(fac.id)}
                  onChange={(e) => setForm((f) => ({
                    ...f,
                    faculties: e.target.checked ? [...f.faculties, fac.id] : f.faculties.filter((id) => id !== fac.id),
                  }))}
                />
                <span style={{ fontSize: ".84rem" }}>{fac.label}</span>
              </label>
            ))}
          </div>

          {form.type === "Computer LAB" && (
            <div style={{ display: "flex", gap: ".8rem", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: ".78rem", fontWeight: 700 }}>Projector</div>
                <label style={{ marginRight: ".6rem" }}><input type="radio" name="proj" value="yes" checked={form.hasProjector === true} onChange={() => setForm((f) => ({ ...f, hasProjector: true }))} /> Yes</label>
                <label><input type="radio" name="proj" value="no" checked={form.hasProjector === false} onChange={() => setForm((f) => ({ ...f, hasProjector: false }))} /> No</label>
              </div>
              <div>
                <div style={{ fontSize: ".78rem", fontWeight: 700 }}>Smart screen</div>
                <label style={{ marginRight: ".6rem" }}><input type="radio" name="smart" value="yes" checked={form.hasSmartScreen === true} onChange={() => setForm((f) => ({ ...f, hasSmartScreen: true }))} /> Yes</label>
                <label><input type="radio" name="smart" value="no" checked={form.hasSmartScreen === false} onChange={() => setForm((f) => ({ ...f, hasSmartScreen: false }))} /> No</label>
              </div>
            </div>
          )}

          {form.type === "Lecture Hall" && (
            <div>
              <div style={{ fontSize: ".78rem", fontWeight: 700 }}>Projector</div>
              <label><input type="radio" name="proj_lecture" value="yes" checked readOnly disabled /> Yes (required)</label>
            </div>
          )}
          <button className="btn btn-blue" onClick={save}>{editing ? "Update" : "Add Venue"}</button>
        </div>
      </div>
      <div className="panel"><h3>All Venues</h3>
        <div className="table-wrap"><table>
          <thead><tr><th>Name</th><th>Type</th><th>Capacity</th><th>Actions</th></tr></thead>
          <tbody>{db.venues.map((v) => (
            <tr key={v.id}>
              <td><strong>{v.name}</strong></td>
              <td><span className={`badge ${THEORY_VENUE_TYPES.has(v.type) ? "badge-blue" : v.type === "Engineering Workshop" ? "badge-amber" : "badge-teal"}`}>{v.type}</span></td>
              <td>{v.capacity}</td>
              <td><div className="btn-row"><button className="btn btn-outline btn-sm" onClick={() => edit(v)}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => del(v.id)}>Delete</button></div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}

// ─── Users Tab ────────────────────────────────────────────────────────────────
function UsersTab({ db, setDb, toast }) {
  const emptyForm = { name: "", email: "", role: "Scheduler", password: "", courses: [] };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const roleOptions = editingId ? ["Admin", "Scheduler", "Lecturer", "Student"] : ["Admin", "Scheduler", "Lecturer"];

  const refreshUsers = async () => {
    const response = await fetch(`${API_BASE}/api/admin/users`);
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Failed to load users");
    }
    setDb((d) => ({ ...d, users: normalizeAuthDb({ users: payload.users }).users }));
  };

  const save = async () => {
    if (!form.name || !form.email || !form.role) { toast("Fill all fields.", "error"); return; }
    if (!editingId && !form.password) { toast("Password is required for new users.", "error"); return; }
    if (!editingId && form.role === "Student") { toast("Students must self-register via Sign Up.", "error"); return; }

    const isStaff = ["Admin", "Scheduler", "Lecturer"].includes(form.role);
    if (isStaff && !form.email.toLowerCase().endsWith("@tut.ac.za")) {
      toast("Staff email must end with @tut.ac.za", "error");
      return;
    }
    if (form.role === "Student" && !form.email.toLowerCase().endsWith("@tut4life.ac.za")) {
      toast("Student email must end with @tut4life.ac.za", "error");
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingId ? `${API_BASE}/api/admin/users/${editingId}` : `${API_BASE}/api/admin/users`;
      const method = editingId ? "PUT" : "POST";
      const selectedCourses = form.role === "Lecturer" ? form.courses : [];
      const body = editingId
        ? { name: form.name, email: form.email, role: form.role, courses: selectedCourses, ...(form.password ? { password: form.password } : {}) }
        : { name: form.name, email: form.email, role: form.role, password: form.password, courses: selectedCourses };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to save user");
      }

      await refreshUsers();
      setForm(emptyForm);
      setEditingId(null);
      toast(editingId ? "User updated." : "User added.", "success");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const edit = (user) => {
    setEditingId(user.id);
    setForm({ name: user.name, email: user.email, role: user.role, password: "", courses: user.courses || [] });
  };

  const del = async (id) => {
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to delete user");
      }
      await refreshUsers();
      toast("User removed.", "success");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="panel"><h3>{editingId ? "Edit User" : "Add User"}</h3>
        <div className="form-grid">
          <input placeholder="Full name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <input placeholder="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
            {roleOptions.map((r) => <option key={r}>{r}</option>)}
          </select>
          <input placeholder={editingId ? "New password (optional)" : "Password"} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          {form.role === "Lecturer" && (
            <select value="" onChange={(e) => {
              const courseId = e.target.value;
              if (!courseId) return;
              setForm((f) => ({ ...f, courses: [...new Set([...(f.courses || []), courseId])] }));
            }}>
              <option value="">Add module by code/name</option>
              {db.courses
                .filter((c) => !(form.courses || []).includes(c.id))
                .map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </select>
          )}
          {form.role === "Lecturer" && (
            <div className="form-full" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: ".55rem .7rem", background: "#f8fbff" }}>
              <div style={{ fontSize: ".8rem", color: "var(--muted)", marginBottom: ".45rem" }}>Assigned modules</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                {(form.courses || []).map((courseId) => {
                  const course = db.courses.find((c) => c.id === courseId);
                  if (!course) return null;
                  return (
                    <button
                      key={courseId}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setForm((f) => ({ ...f, courses: (f.courses || []).filter((id) => id !== courseId) }))}
                      style={{ padding: ".2rem .5rem" }}
                    >
                      {course.code} <SystemIcon name="x" size={12} />
                    </button>
                  );
                })}
                {(form.courses || []).length === 0 && <span style={{ fontSize: ".78rem", color: "var(--muted)", fontStyle: "italic" }}>No modules selected.</span>}
              </div>
            </div>
          )}
          <button className="btn btn-blue" onClick={save} disabled={saving}>{editingId ? "Update User" : "Add User"}</button>
          {editingId && <button className="btn btn-outline" onClick={() => { setEditingId(null); setForm(emptyForm); }} disabled={saving}>Cancel</button>}
        </div>
      </div>
      <div className="panel"><h3>All Users ({db.users.length})</h3>
        <div className="table-wrap"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Modules / Students</th><th>Actions</th></tr></thead>
          <tbody>{db.users.map((u) => (
            <tr key={u.id}>
              <td><div style={{ display: "flex", alignItems: "center", gap: ".6rem" }}><div className="avatar" style={{ width: 28, height: 28, fontSize: ".72rem" }}>{initials(u.name)}</div>{u.name}</div></td>
              <td style={{ color: "var(--muted)" }}>{u.email}</td>
              <td><span className={`badge ${{ Admin: "badge-rose", Scheduler: "badge-amber", Lecturer: "badge-blue", Student: "badge-teal" }[u.role]}`}>{u.role}</span></td>
              <td>
                {u.role !== "Lecturer"
                  ? <span style={{ color: "var(--muted)" }}>—</span>
                  : (() => {
                    const taughtCourses = db.courses.filter((c) => (u.courses || []).includes(c.id));
                    const taughtCourseIds = new Set(taughtCourses.map((c) => c.id));
                    const linkedStudents = db.users.filter((s) => s.role === "Student" && (s.courses || []).some((courseId) => taughtCourseIds.has(courseId)));
                    return (
                      <div>
                        <div style={{ fontSize: ".78rem", color: "var(--ink)", fontWeight: 600 }}>{taughtCourses.map((c) => c.code).join(", ") || "No modules"}</div>
                        <div style={{ fontSize: ".74rem", color: "var(--muted)" }}>{linkedStudents.length} linked student{linkedStudents.length === 1 ? "" : "s"}</div>
                      </div>
                    );
                  })()}
              </td>
              <td><div className="btn-row"><button className="btn btn-outline btn-sm" onClick={() => edit(u)} disabled={saving}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => del(u.id)} disabled={saving}>Remove</button></div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}

// ─── Allocations Tab ──────────────────────────────────────────────────────────
function AllocationsTab({ db, setDb, toast, userId, conflictFocusIds = [], onConflictFocusHandled }) {
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const [selectedYearOfStudy, setSelectedYearOfStudy] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedSemesterType, setSelectedSemesterType] = useState("");
  const [viewMode, setViewMode] = useState("view");
  const [editingAllocationId, setEditingAllocationId] = useState(null);
  const [editForm, setEditForm] = useState({ courseId: "", sessionType: "Theory", venueId: "", lecturerId: "", date: "", startTime: "", endTime: "" });
  const [debugLog, setDebugLog] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const conflictFocusSet = useMemo(() => new Set(conflictFocusIds), [conflictFocusIds]);

  const [generating, setGenerating] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ courseId: '', groupIds: [], lecturerId: '', venueId: '', day: 'Monday', startTime: '', endTime: '', notes: '' });
  const [formValidationErrors, setFormValidationErrors] = useState([]);
  const [genStage, setGenStage] = useState("");
  const [genWarnings, setGenWarnings] = useState([]);
  const [genFailedSessions, setGenFailedSessions] = useState([]);
  const [genMetrics, setGenMetrics] = useState(null);
  const [genRecommendations, setGenRecommendations] = useState([]);

  const facultyNames = useMemo(() => FACULTIES.map((f) => f.id), []);
  const lecturers = useMemo(() => db.users.filter((user) => user.role === "Lecturer"), [db.users]);
  const facultyCourses = useMemo(
    () => db.courses
      .filter((course) => getCourseFaculty(course) === selectedFaculty)
      .filter((course) => (selectedYearOfStudy ? String(course.yearOfStudy || "") === selectedYearOfStudy : true))
      .filter((course) => semesterMatchesSelection(course.semesterType, selectedSemesterType))
      .sort((a, b) => a.code.localeCompare(b.code)),
    [db.courses, selectedFaculty, selectedYearOfStudy, selectedSemesterType]
  );
  const facultyAcademicCourses = useMemo(() => {
    const academicCourses = db.academicCourses && db.academicCourses.length ? db.academicCourses : ACADEMIC_COURSES;
    return getFacultyCourseCatalog(academicCourses, selectedFaculty)
      .sort((a, b) => (a.code || "").localeCompare(b.code || ""));
  }, [db.academicCourses, selectedFaculty]);
  const facultyAllocations = useMemo(
    () => getAutoAllocations(db).filter((allocation) => {
      const course = db.courses.find((c) => c.id === allocation.courseId);
      const allocationFaculty = String(allocation?.facultyName || allocation?.facultyId || "").trim();
      const courseFaculty = getCourseFaculty(course);
      if (courseFaculty !== selectedFaculty && allocationFaculty !== selectedFaculty) return false;

      const allocationYear = String(course?.yearOfStudy || allocation?.yearOfStudy || "").trim();
      if (selectedYearOfStudy && allocationYear && allocationYear !== selectedYearOfStudy) return false;

      const semesterType = course?.semesterType || allocation?.semesterType || allocation?.courseSemesterType || "";
      if (!allocationSemesterMatchesSelection({ ...allocation, semesterType }, selectedSemesterType)) return false;
      return true;
    }),
    [db.allocations, db.courses, selectedFaculty, selectedYearOfStudy, selectedSemesterType]
  );
  const mergedFacultyAllocations = useMemo(() => {
    const mergedMap = new Map();
    const ordered = [...facultyAllocations].sort((a, b) => {
      const dayDiff = String(a.date || "").localeCompare(String(b.date || ""));
      if (dayDiff !== 0) return dayDiff;
      const startDiff = toMin(a.startTime) - toMin(b.startTime);
      if (startDiff !== 0) return startDiff;
      return String(a.courseId || "").localeCompare(String(b.courseId || ""));
    });

    for (const allocation of ordered) {
      const key = [
        allocation.courseId,
        allocation.date,
        allocation.startTime,
        allocation.endTime,
        allocation.venueId,
        allocation.lecturerId,
        allocation.sessionType,
        allocation.generatedBy,
      ].join("::");

      const currentGroupIds = Array.isArray(allocation.groupIds) && allocation.groupIds.length > 0
        ? allocation.groupIds
        : allocation.groupId
          ? [allocation.groupId]
          : [];
      const currentGroupNames = Array.isArray(allocation.groupNames) && allocation.groupNames.length > 0
        ? allocation.groupNames
        : allocation.groupName
          ? [allocation.groupName]
          : [];

      const existing = mergedMap.get(key);
      if (!existing) {
        mergedMap.set(key, {
          ...allocation,
          groupIds: currentGroupIds,
          groupNames: currentGroupNames,
          groupId: allocation.groupId || currentGroupIds[0] || null,
          groupName: formatGroupLabel(currentGroupNames.length ? currentGroupNames : allocation.groupName, allocation.groupName || "Group"),
          groupSizeTotal: Number(allocation.groupSizeTotal || allocation.groupSize || 0),
        });
        continue;
      }

      const mergedGroupIds = [...new Set([...(existing.groupIds || []), ...currentGroupIds])];
      const mergedGroupNames = [...new Set([...(existing.groupNames || []), ...currentGroupNames])];
      mergedMap.set(key, {
        ...existing,
        groupIds: mergedGroupIds,
        groupNames: mergedGroupNames,
        groupId: existing.groupId || mergedGroupIds[0] || null,
        groupName: formatGroupLabel(mergedGroupNames.length ? mergedGroupNames : existing.groupName, existing.groupName || "Group"),
        groupSizeTotal: Number(existing.groupSizeTotal || existing.groupSize || 0) + Number(allocation.groupSizeTotal || allocation.groupSize || 0),
      });
    }

    return [...mergedMap.values()];
  }, [facultyAllocations]);
  const weekDates = useMemo(() => {
    const today = new Date();
    const currentDay = today.getDay();
    const offset = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(today);
    monday.setDate(today.getDate() + offset);
    return DAYS.map((_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date.toISOString().slice(0, 10);
    });
  }, []);

  useEffect(() => {
    if (!selectedFaculty && facultyNames.length > 0) {
      setSelectedFaculty(facultyNames[0]);
    }
  }, [facultyNames, selectedFaculty]);

  useEffect(() => {
    if (selectedFaculty && !facultyNames.includes(selectedFaculty)) {
      setSelectedFaculty(facultyNames[0] || "");
    }
  }, [facultyNames, selectedFaculty]);

  const timetableExportRef = useRef(null);

  const venueIsFacultyAllowed = useCallback((venue) => {
    const faculties = Array.isArray(venue?.faculties) ? venue.faculties : [];
    if (!faculties.length) return true;
    return faculties.includes(selectedFaculty);
  }, [selectedFaculty]);

  const theoryVenues = useMemo(
    () => db.venues.filter((venue) => THEORY_VENUE_TYPES.has(venue.type)).filter(venueIsFacultyAllowed),
    [db.venues, venueIsFacultyAllowed],
  );
  const practicalVenues = useMemo(
    () => db.venues.filter((venue) => !THEORY_VENUE_TYPES.has(venue.type)).filter(venueIsFacultyAllowed),
    [db.venues, venueIsFacultyAllowed],
  );

  const courseById = useMemo(() => new Map((db.courses || []).map((course) => [course.id, course])), [db.courses]);

  const getCourseGroups = useCallback((course) => {
    if (!course) return [];
    const explicitGroups = Array.isArray(course.groups) ? course.groups.filter(Boolean) : [];
    if (explicitGroups.length > 0) {
      return explicitGroups.map((group, index) => ({
        id: group.id || `${course.id}-g${index + 1}`,
        groupName: group.groupName || group.name || `Group ${index + 1}`,
        lecturerId: group.lecturerId || course.lecturerId || "",
        size: Number(group.size || group.groupSize || group.students || course.groupSize || 0),
      }));
    }

    const fallbackCount = Math.max(1, Number.parseInt(course.numGroups, 10) || 1);
    return Array.from({ length: fallbackCount }, (_, index) => ({
      id: `${course.id}-g${index + 1}`,
      groupName: `Group ${index + 1}`,
      lecturerId: course.lecturerId || "",
      size: Number(course.groupSize || course.size || 0),
    }));
  }, []);

  const getCourseRequiredHours = useCallback((course) => Number(course?.requiredHours ?? course?.weeklyHours ?? 0) || 0, []);

  const getCourseClassType = useCallback((course) => {
    if (!course) return "Theory";
    if (course.classType) return course.classType;
    if (course.sessionType) return course.sessionType;
    if (course.requiresLab) return "Practical";
    return "Theory";
  }, []);

  const getAllocationDurationHours = useCallback((allocation) => {
    const minutes = toMin(allocation?.endTime) - toMin(allocation?.startTime);
    return Number.isFinite(minutes) && minutes > 0 ? minutes / 60 : 0;
  }, []);

  const getGroupMatch = useCallback((allocation, groupId) => {
    if (!allocation || !groupId) return false;
    if (allocation.groupId === groupId) return true;
    return Array.isArray(allocation.groupIds) && allocation.groupIds.includes(groupId);
  }, []);

  const selectedCourse = useMemo(
    () => courseById.get(addForm.courseId) || null,
    [addForm.courseId, courseById]
  );

  const visibleModules = useMemo(() => {
    return facultyCourses
      .map((course) => {
        const groups = getCourseGroups(course);
        const groupSummaries = groups.map((group) => {
          const requiredHours = getCourseRequiredHours(course);
          const groupAllocations = (db.allocations || []).filter((allocation) => allocation.generatedBy === "auto" || allocation.generatedBy === "manual")
            .filter((allocation) => allocation.courseId === course.id)
            .filter((allocation) => getGroupMatch(allocation, group.id));
          const allocatedHours = groupAllocations.reduce((sum, allocation) => sum + getAllocationDurationHours(allocation), 0);
          return {
            ...group,
            requiredHours,
            allocatedHours,
            remainingHours: Math.max(0, requiredHours - allocatedHours),
          };
        });
        const totalAllocatedHours = groupSummaries.reduce((sum, group) => sum + group.allocatedHours, 0);
        const totalRequiredHours = groupSummaries.reduce((sum, group) => sum + group.requiredHours, 0);
        const totalRemainingHours = Math.max(0, totalRequiredHours - totalAllocatedHours);
        const hasRemainingGroup = groupSummaries.some((group) => group.remainingHours > 0);
        return { course, requiredHours: totalRequiredHours, totalAllocatedHours, totalRemainingHours, groupSummaries, hasRemainingGroup };
      })
      .filter((entry) => entry.hasRemainingGroup)
      .sort((a, b) => a.course.code.localeCompare(b.course.code));
  }, [db.allocations, facultyCourses, getAllocationDurationHours, getCourseGroups, getCourseRequiredHours, getGroupMatch]);

  const selectedModuleSummary = useMemo(
    () => visibleModules.find((entry) => entry.course.id === addForm.courseId) || null,
    [addForm.courseId, visibleModules]
  );

  const selectedGroups = useMemo(() => {
    if (!selectedCourse) return [];
    const groups = getCourseGroups(selectedCourse);
    return groups.filter((group) => addForm.groupIds.includes(group.id));
  }, [addForm.groupIds, getCourseGroups, selectedCourse]);

  const selectedDayDate = useMemo(() => {
    const index = DAYS.indexOf(addForm.day);
    return index >= 0 ? weekDates[index] : weekDates[0];
  }, [addForm.day, weekDates]);

  const selectedModuleType = useMemo(() => getCourseClassType(selectedCourse), [getCourseClassType, selectedCourse]);

  const availableLecturers = useMemo(() => {
    return lecturers.filter((lecturer) => {
      const facultyCoursesForLecturer = (lecturer.courses || []).some((courseId) => {
        const course = courseById.get(courseId);
        return course && getCourseFaculty(course) === selectedFaculty;
      });
      const facultyMatches = facultyCoursesForLecturer || lecturer.facultyId === selectedFaculty || lecturer.facultyName === selectedFaculty || lecturer.faculty === selectedFaculty;
      if (!facultyMatches) return false;
      if (!selectedDayDate || !addForm.startTime || !addForm.endTime) return true;
      const busy = (db.allocations || []).some((allocation) => (
        allocation.lecturerId === lecturer.id
        && allocation.date === selectedDayDate
        && overlaps(allocation.startTime, allocation.endTime, addForm.startTime, addForm.endTime)
      ));
      return !busy;
    });
  }, [addForm.endTime, addForm.startTime, courseById, db.allocations, lecturers, selectedDayDate, selectedFaculty]);

  const availableVenues = useMemo(() => {
    const capacityNeed = selectedGroups.length > 1
      ? selectedGroups.reduce((sum, group) => sum + Number(group.size || selectedCourse?.groupSize || 0), 0)
      : Number(selectedGroups[0]?.size || selectedCourse?.groupSize || 0);

    return db.venues.filter((venue) => {
      if (!venueIsFacultyAllowed(venue)) return false;
      if (selectedCourseTypeNeedsLab(selectedModuleType) && THEORY_VENUE_TYPES.has(venue.type)) return false;
      if (!selectedCourseTypeNeedsLab(selectedModuleType) && !THEORY_VENUE_TYPES.has(venue.type)) return false;
      if (capacityNeed && Number(venue.capacity || 0) < capacityNeed) return false;
      if (!selectedDayDate || !addForm.startTime || !addForm.endTime) return true;
      const busy = (db.allocations || []).some((allocation) => (
        allocation.venueId === venue.id
        && allocation.date === selectedDayDate
        && overlaps(allocation.startTime, allocation.endTime, addForm.startTime, addForm.endTime)
      ));
      return !busy;
    });
  }, [addForm.endTime, addForm.startTime, db.allocations, selectedCourse?.groupSize, selectedGroups, selectedDayDate, selectedModuleType, venueIsFacultyAllowed]);

  const selectedGroupOptions = useMemo(() => {
    if (!selectedCourse) return [];
    return getCourseGroups(selectedCourse);
  }, [getCourseGroups, selectedCourse]);

  const remainingHoursByGroup = useMemo(() => {
    const course = selectedCourse;
    if (!course) return new Map();
    const groupOptions = getCourseGroups(course);
    const map = new Map();
    for (const group of groupOptions) {
      const requiredHours = getCourseRequiredHours(course);
      const groupAllocations = (db.allocations || [])
        .filter((allocation) => allocation.courseId === course.id)
        .filter((allocation) => getGroupMatch(allocation, group.id));
      const allocatedHours = groupAllocations.reduce((sum, allocation) => sum + getAllocationDurationHours(allocation), 0);
      map.set(group.id, Math.max(0, requiredHours - allocatedHours));
    }
    return map;
  }, [db.allocations, getAllocationDurationHours, getCourseGroups, getCourseRequiredHours, getGroupMatch, selectedCourse]);

  const getAddClassErrors = useCallback(() => {
    const errors = [];
    if (!selectedCourse) errors.push("Select a module code.");
    if (!addForm.groupIds.length) errors.push("Select at least one group.");
    if (addForm.groupIds.length > 2) errors.push("Shared Session Conflict: Maximum of 2 groups allowed in a shared class.");
    if (!addForm.lecturerId) errors.push("Select a lecturer.");
    if (!addForm.venueId) errors.push("Select a venue.");
    if (!addForm.day) errors.push("Select a day.");
    if (!addForm.startTime || !addForm.endTime) errors.push("Select both start and end time.");

    if (selectedCourse && addForm.startTime && addForm.endTime && toMin(addForm.startTime) >= toMin(addForm.endTime)) {
      errors.push("End Time must be later than Start Time.");
    }

    if (selectedCourse) {
      const selectedDuration = addForm.startTime && addForm.endTime ? ((toMin(addForm.endTime) - toMin(addForm.startTime)) / 60) : 0;
      const groupRemainingHours = addForm.groupIds.map((groupId) => remainingHoursByGroup.get(groupId) ?? 0);
      const minRemainingHours = groupRemainingHours.length ? Math.min(...groupRemainingHours) : 0;
      const recoveryMatch = genFailedSessions.some((session) => session.courseId === selectedCourse.id && addForm.groupIds.includes(session.groupId));
      if (!recoveryMatch && selectedDuration > minRemainingHours) errors.push("Allocation exceeds remaining required hours.");

      const dayAllocations = (db.allocations || []).filter((allocation) => allocation.date === selectedDayDate);
      const moduleDuplicate = dayAllocations.some((allocation) => allocation.courseId === selectedCourse.id && addForm.groupIds.some((groupId) => getGroupMatch(allocation, groupId)));
      if (moduleDuplicate) errors.push("Duplicate Class Detected: This module already has a session for the selected group on this day.");

      const groupConflict = addForm.groupIds.some((groupId) => dayAllocations.some((allocation) => getGroupMatch(allocation, groupId) && overlaps(allocation.startTime, allocation.endTime, addForm.startTime, addForm.endTime)));
      if (groupConflict) errors.push("Scheduling Conflict: Group already has a class scheduled during this period.");

      const lecturerConflict = dayAllocations.some((allocation) => allocation.lecturerId === addForm.lecturerId && overlaps(allocation.startTime, allocation.endTime, addForm.startTime, addForm.endTime));
      if (lecturerConflict) errors.push(`Scheduling Conflict: Lecturer ${lecturers.find((lecturer) => lecturer.id === addForm.lecturerId)?.name || "selected lecturer"} is already assigned to another class during this time.`);

      const venue = db.venues.find((entry) => entry.id === addForm.venueId);
      const venueConflict = dayAllocations.some((allocation) => allocation.venueId === addForm.venueId && overlaps(allocation.startTime, allocation.endTime, addForm.startTime, addForm.endTime));
      if (venueConflict) errors.push(`Scheduling Conflict: Venue ${venue?.name || addForm.venueId} is already occupied on ${addForm.day} from ${addForm.startTime} to ${addForm.endTime}.`);

      const capacityNeed = addForm.groupIds.length > 1
        ? addForm.groupIds.reduce((sum, groupId) => sum + Number(selectedGroupOptions.find((group) => group.id === groupId)?.size || selectedCourse.groupSize || 0), 0)
        : Number(selectedGroupOptions.find((group) => group.id === addForm.groupIds[0])?.size || selectedCourse.groupSize || 0);
      if (venue && Number(venue.capacity || 0) < capacityNeed) {
        errors.push(`Capacity Conflict: Venue ${venue.name} accommodates ${venue.capacity} students, but the selected group(s) contain ${capacityNeed} students.`);
      }

      const anyRemaining = addForm.groupIds.some((groupId) => (remainingHoursByGroup.get(groupId) ?? 0) > 0);
      if (!anyRemaining && !recoveryMatch) {
        errors.push("This module has no remaining hours to allocate.");
      }
    }

    return errors;
  }, [addForm.day, addForm.endTime, addForm.groupIds, addForm.lecturerId, addForm.venueId, addForm.startTime, db.allocations, db.venues, genFailedSessions, getAllocationDurationHours, getCourseRequiredHours, getGroupMatch, lecturers, remainingHoursByGroup, selectedCourse, selectedDayDate, selectedGroupOptions]);

  const allocationMatchesActiveContext = useCallback((allocation) => {
    const course = db.courses.find((entry) => entry.id === allocation?.courseId);
    if (!course) return false;
    if (getCourseFaculty(course) !== selectedFaculty) return false;
    if (selectedYearOfStudy && String(course.yearOfStudy || allocation?.yearOfStudy || "") !== selectedYearOfStudy) return false;
    if (selectedSemesterType && !allocationSemesterMatchesSelection({ ...allocation, semesterType: allocation?.semesterType || course.semesterType }, selectedSemesterType)) return false;
    return true;
  }, [db.courses, selectedFaculty, selectedSemesterType, selectedYearOfStudy]);

  const getGenerationDuplicateWarnings = useCallback((allocations) => {
    const grouped = new Map();
    for (const allocation of allocations || []) {
      if (!allocationMatchesActiveContext(allocation)) continue;
      const courseId = allocation?.courseId;
      const date = allocation?.date;
      const groupIds = Array.isArray(allocation?.groupIds) && allocation.groupIds.length > 0
        ? allocation.groupIds
        : allocation?.groupId
          ? [allocation.groupId]
          : [];
      for (const groupId of groupIds) {
        const key = `${courseId}::${groupId}::${date}`;
        const entries = grouped.get(key) || [];
        entries.push(allocation);
        grouped.set(key, entries);
      }
    }

    return [...grouped.entries()]
      .filter(([, entries]) => entries.length > 1)
      .map(([, entries]) => {
        const sample = entries[0] || {};
        const course = db.courses.find((entry) => entry.id === sample.courseId);
        const groupId = sample.groupId || sample.groupIds?.[0] || 'group';
        const groupLabel = getCourseGroups(course).find((group) => group.id === groupId)?.groupName || groupId;
        const dayLabel = sample.date
          ? new Date(`${sample.date}T00:00:00`).toLocaleDateString([], { weekday: "long" })
          : 'selected day';
        const timeList = entries
          .map((entry) => `${entry.startTime || '??:??'}-${entry.endTime || '??:??'}`)
          .join(', ');
        return `Duplicate Class Detected: ${course?.code || sample.courseId} ${groupLabel} already has multiple sessions on ${dayLabel} (${timeList}).`;
      });
  }, [allocationMatchesActiveContext, db.courses, getCourseGroups]);

  const addClassErrors = useMemo(() => getAddClassErrors(), [getAddClassErrors]);

  const selectedCourseGroupOptions = useMemo(() => {
    if (!selectedCourse) return [];
    const groupOptions = getCourseGroups(selectedCourse);
    return groupOptions.map((group) => {
      const groupAllocations = (db.allocations || []).filter((allocation) => allocation.courseId === selectedCourse.id && getGroupMatch(allocation, group.id));
      const allocatedHours = groupAllocations.reduce((sum, allocation) => sum + getAllocationDurationHours(allocation), 0);
      const requiredHours = getCourseRequiredHours(selectedCourse);
      return {
        ...group,
        requiredHours,
        allocatedHours,
        remainingHours: Math.max(0, requiredHours - allocatedHours),
      };
    });
  }, [db.allocations, getAllocationDurationHours, getCourseGroups, getCourseRequiredHours, getGroupMatch, selectedCourse]);

  function selectedCourseTypeNeedsLab(classType) {
    return ["Practical", "Workshop", "Lab Session"].includes(classType);
  }

  const courseSessionModes = (course) => {
    const types = course.types || {};
    const practical = types.practical ?? Boolean(course.requiresLab);
    const theory = types.theory ?? !Boolean(course.requiresLab);
    return { practical, theory };
  };

  const randomInt = (max) => (max > 0 ? Math.floor(Math.random() * max) : 0);

  const shuffleArray = (items) => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = randomInt(index + 1);
      [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }
    return copy;
  };

  const getModuleGroups = (course) => {
    const assignedGroups = Array.isArray(course.groups) ? course.groups.filter(Boolean) : [];
    if (assignedGroups.length > 0) {
      return assignedGroups.map((group, index) => ({
        ...group,
        id: group.id || `${course.id}-g${index + 1}`,
        groupName: group.groupName || `Group ${index + 1}`,
        lecturerId: group.lecturerId || lecturerForCourse(course)?.id || "",
      }));
    }

    const fallbackCount = Math.max(1, parseInt(course.numGroups, 10) || 1);
    return Array.from({ length: fallbackCount }, (_, index) => ({
      id: `${course.id}-g${index + 1}`,
      groupName: `Group ${index + 1}`,
      lecturerId: lecturerForCourse(course)?.id || "",
    }));
  };

  const buildDurationPlan = (hours) => {
    const totalHours = Math.max(1, parseInt(hours, 10) || 1);
    const plan = [];
    let remaining = totalHours;
    while (remaining > 0) {
      if (remaining === 3) {
        if (Math.random() < 0.5) {
          plan.push(2, 1);
        } else {
          plan.push(1, 2);
        }
        remaining = 0;
      } else if (remaining >= 2) {
        plan.push(2);
        remaining -= 2;
      } else {
        plan.push(1);
        remaining -= 1;
      }
    }
    return plan;
  };

  const buildSessions = () => {
    const sessions = [];
    facultyCourses.forEach((course) => {
      const modes = courseSessionModes(course);
      const weeklyHours = Math.max(1, parseInt(course.weeklyHours, 10) || 1);
      const durations = buildDurationPlan(weeklyHours);

      // Resolve groups for this module (falls back to a single group)
      const groups = getModuleGroups(course);

      const blocks = durations.map((durationHours) => ({ durationHours, sessionType: "Theory" }));
      if (modes.practical && !modes.theory) {
        blocks.forEach((block) => { block.sessionType = "Practical"; });
      }
      if (modes.practical && modes.theory && blocks.length) {
        // Mixed module must include at least one practical block.
        blocks[0].sessionType = "Practical";
      }

      blocks.forEach((block, index) => {
        const group = groups[index % Math.max(1, groups.length)] || { id: `${course.id}-g1`, groupName: "Group 1" };
        sessions.push({
          course,
          courseSemesterType: normalizeSemesterType(course.semesterType),
          groupId: group.id,
          groupName: group.groupName,
          lecturerId: group.lecturerId || lecturerForCourse(course)?.id || null,
          sessionType: block.sessionType,
          durationHours: block.durationHours,
        });
      });
    });

    // Place constrained sessions first, but randomize within each priority band.
    const ordered = shuffleArray(sessions).sort((a, b) => {
      const aIsPrac = a.sessionType === "Practical" ? 1 : 0;
      const bIsPrac = b.sessionType === "Practical" ? 1 : 0;
      if (aIsPrac !== bIsPrac) return bIsPrac - aIsPrac;
      if (a.durationHours !== b.durationHours) return b.durationHours - a.durationHours;
      return (b.course.groupSize || 0) - (a.course.groupSize || 0);
    });
    return ordered;
  };

  const submitAddClass = () => {
    const errors = getAddClassErrors();
    setFormValidationErrors(errors);
    if (errors.length) {
      toast(errors[0], "error");
      return;
    }

    const groupIds = addForm.groupIds.slice(0, 2);
    const newAlloc = {
      id: nextId("a", db.allocations || []),
      courseId: selectedCourse.id,
      venueId: addForm.venueId,
      lecturerId: addForm.lecturerId,
      date: selectedDayDate,
      startTime: addForm.startTime,
      endTime: addForm.endTime,
      sessionType: selectedModuleType,
      groupId: groupIds[0] || null,
      groupIds: groupIds.length > 1 ? groupIds : undefined,
      notes: addForm.notes || "",
      generatedBy: "manual",
      published: false,
      createdBy: userId,
      createdAt: new Date().toISOString(),
      facultyName: selectedFaculty,
      yearOfStudy: selectedYearOfStudy,
      semesterType: selectedSemesterType,
    };

    const updatedAlloc = [...(db.allocations || []), newAlloc];
    setDb((current) => ({ ...current, allocations: updatedAlloc }));
    persistAutoAllocations({ ...db, allocations: updatedAlloc });
    setAddModalOpen(false);
    setAddForm({ courseId: "", groupIds: [], lecturerId: "", venueId: "", day: "Monday", startTime: "", endTime: "", notes: "" });
    setFormValidationErrors([]);
    toast("Class added successfully.", "success");
  };

  const selectVenue = (course, sessionType, skipEquipment = false) => {
    const candidates = sessionType === "Practical" ? practicalVenues : theoryVenues;
    if (!candidates.length) return null;
    // Prefer smallest-capacity venue that fits the group to optimize space
    const sorted = [...candidates].sort((a, b) => (a.capacity || 0) - (b.capacity || 0));
    // If practical, prefer venues with computers/equipment when available
    for (const v of sorted) {
      if ((v.capacity || 0) < (course.groupSize || 0)) continue;
      if (sessionType === "Practical") {
        if (v.hasComputers === true || v.hasProjector === true || v.hasSmartScreen === true) return v;
        if (skipEquipment) return v;
        // otherwise keep searching for equipped rooms
        continue;
      }
      // theory session: avoid computer labs unless admin allows fallback
      if (!THEORY_VENUE_TYPES.has(v.type)) {
        // it's a lab; skip unless course explicitly allows fallback
        if (course.allowsLabFallback) return v;
        continue;
      }
      return v;
    }
    // fallback: accept any that fit capacity
    const fallback = sorted.find((v) => (v.capacity || 0) >= (course.groupSize || 0));
    return fallback || null;
  };

  const lecturerForCourse = (course) => {
    const assignedByCourse = lecturers.find((user) => (user.courses || []).includes(course.id));
    if (assignedByCourse) return assignedByCourse;
    const assignedByGroups = lecturers.find((user) => (course.groups || []).some((group) => group.lecturerId === user.id));
    return assignedByGroups || null;
  };

  const startEdit = (allocation) => {
    setEditingAllocationId(allocation.id);
    setEditForm({
      courseId: allocation.courseId,
      sessionType: allocation.sessionType || (allocation.courseId && db.courses.find((course) => course.id === allocation.courseId)?.requiresLab ? "Practical" : "Theory"),
      venueId: allocation.venueId,
      lecturerId: allocation.lecturerId,
      date: allocation.date,
      startTime: allocation.startTime,
      endTime: allocation.endTime,
    });
    setViewMode("edit");
  };

  const clearEdit = () => {
    setEditingAllocationId(null);
    setEditForm({ sessionType: "Theory", venueId: "", lecturerId: "", date: "", startTime: "", endTime: "" });
  };

  const closeConfirmDialog = () => setConfirmDialog(null);

  useEffect(() => {
    if (!conflictFocusIds.length) return;
    const focusedAllocation = getAutoAllocations(db).find((allocation) => conflictFocusSet.has(allocation.id));
    if (!focusedAllocation) return;
    const focusedCourse = db.courses.find((course) => course.id === focusedAllocation.courseId);
    const focusedFaculty = getCourseFaculty(focusedCourse);
    if (focusedFaculty) {
      setSelectedFaculty(focusedFaculty);
    }
    setSelectedYearOfStudy("");
    setSelectedSemesterType("");
    setViewMode("view");
    clearEdit();
    if (typeof onConflictFocusHandled === "function") {
      onConflictFocusHandled();
    }
  }, [conflictFocusIds, conflictFocusSet, db, onConflictFocusHandled]);

  const generateTimetable = async () => {
    if (!selectedFaculty) {
      toast("Select a faculty first.", "error");
      return;
    }
    if (!selectedYearOfStudy) {
      toast("Select year of study before generating timetable.", "error");
      return;
    }
    if (!selectedSemesterType) {
      toast("Select semester type before generating timetable.", "error");
      return;
    }
    if (!selectedCourseId) {
      toast("Select a course before generating timetable.", "error");
      setGenerating(false);
      return;
    }
    // Map selected academic-course to its module entries (db.courses) via academicCourseId
    const coursesToGenerate = facultyCourses.filter((c) => String(c.academicCourseId || "") === String(selectedCourseId));
    if (!coursesToGenerate.length) {
      toast("No modules found for selected faculty, year of study, semester, and course selection.", "error");
      return;
    }
    setGenerating(true);
    setGenWarnings([]);
    setGenMetrics(null);
    setGenStage("Preparing timetable phases");
    await new Promise((r) => setTimeout(r, 50));

    const currentCourseIds = new Set(coursesToGenerate.map((course) => course.id));
    const existingAllocs = (db.allocations || []).filter((allocation) => (
      currentCourseIds.has(allocation.courseId)
      && (
        allocation.generatedBy !== "auto"
        || allocation.facultyName !== selectedFaculty
        || String(allocation.yearOfStudy || "") !== selectedYearOfStudy
        || String(allocation.semesterType || "") !== selectedSemesterType
      )
    ));
    const duplicateWarnings = getGenerationDuplicateWarnings(existingAllocs);
    if (duplicateWarnings.length) {
      setGenWarnings(duplicateWarnings);
      setGenRecommendations([]);
      setGenMetrics(null);
      setGenFailedSessions([]);
      setGenerating(false);
      setGenStage("");
      toast(duplicateWarnings[0], "error", 10000);
      return;
    }
    const lecturerUsers = db.users.filter((user) => user.role === "Lecturer");

    const schedulerResult = scheduleTimetable({
      courses: coursesToGenerate,
      venues: db.venues || [],
      lecturers: lecturerUsers,
      baseAllocations: existingAllocs,
      selectedFaculty,
      selectedYearOfStudy,
      selectedSemesterType,
      days: DAYS,
      slots: SLOTS,
      onProgress: ({ phase, message }) => {
        setGenStage(message || phase);
      },
    });

    if (Array.isArray(schedulerResult.validationErrors) && schedulerResult.validationErrors.length > 0) {
      const preview = schedulerResult.validationErrors
        .slice(0, 3)
        .map((entry) => `${entry.courseCode || entry.courseName || entry.courseId} / ${entry.groupName || entry.groupId}: expected ${entry.expectedHours}h, got ${entry.actualHours}h (${entry.actualSessions}/${entry.expectedSessions} sessions)`);
      setGenWarnings([`Validation mismatch: ${schedulerResult.validationErrors.length} module/group assignment(s) need review.`, ...preview]);
      toast(`Generated timetable with ${schedulerResult.validationErrors.length} validation warning(s).`, "warn", 10000);
    }

    const updatedAlloc = [...existingAllocs, ...(schedulerResult.allocations || [])];
    setDb((current) => ({ ...current, allocations: updatedAlloc }));
    persistAutoAllocations({ ...db, allocations: updatedAlloc });
    clearEdit();
    setViewMode("view");
    setGenStage("Finalizing schedule");
    await new Promise((r) => setTimeout(r, 40));
    setGenerating(false);
    setGenStage("");
    setGenWarnings(schedulerResult.warnings || []);
    setGenFailedSessions(schedulerResult.failedSessions || []);
    setGenRecommendations(schedulerResult.recommendations || []);
    setGenMetrics(schedulerResult.metrics || null);

    if ((schedulerResult.warnings || []).length) {
      toast(`Generated with warnings: ${(schedulerResult.warnings || []).slice(0, 3).join('; ')}${schedulerResult.warnings.length > 3 ? '...' : ''}`, "warn", 10000);
    } else {
      toast(`Timetable generated for ${selectedFaculty} (${toYearLabel(selectedYearOfStudy)}, ${selectedSemesterType}) - quality ${schedulerResult.metrics?.overall ?? 100}/100.`, "success");
    }
  };

  // Recompute generation warnings/metrics using current manual allocations but do not overwrite allocations.
  const recomputeGenerationDiagnostics = () => {
    try {
      if (!selectedFaculty) return;
      setGenStage("Re-evaluating timetable");
      // Build the same existingAllocs filter used during full generation so the scheduler respects manual entries
        const coursesToEvaluate = selectedCourseId ? facultyCourses.filter((c) => String(c.academicCourseId || "") === String(selectedCourseId)) : facultyCourses;
      const currentCourseIds = new Set(coursesToEvaluate.map((course) => course.id));
      const existingAllocs = (db.allocations || []).filter((allocation) => (
        currentCourseIds.has(allocation.courseId)
        && (
          allocation.generatedBy !== "auto"
          || allocation.facultyName !== selectedFaculty
          || String(allocation.yearOfStudy || "") !== selectedYearOfStudy
          || String(allocation.semesterType || "") !== selectedSemesterType
        )
      ));
      const lecturerUsers = db.users.filter((user) => user.role === "Lecturer");
      const schedulerResult = scheduleTimetable({
        courses: coursesToEvaluate,
        venues: db.venues || [],
        lecturers: lecturerUsers,
        baseAllocations: existingAllocs,
        selectedFaculty,
        selectedYearOfStudy,
        selectedSemesterType,
        days: DAYS,
        slots: SLOTS,
      });
      setGenWarnings(schedulerResult.warnings || []);
      setGenFailedSessions(schedulerResult.failedSessions || []);
      setGenRecommendations(schedulerResult.recommendations || []);
      setGenMetrics(schedulerResult.metrics || null);
      setGenStage("");
    } catch (e) {
      console.error('Recompute diagnostics failed', e);
    }
  };

  const saveEdit = () => {
    if (!editingAllocationId) return;
    const existingAllocation = db.allocations.find((allocation) => allocation.id === editingAllocationId) || null;
    const payload = { ...(existingAllocation || {}), ...editForm };
    // Normalize date/time inputs (accept `MM/DD/YYYY`, `08:00 AM` etc.)
    const normalizeDateVal = (d) => {
      if (!d) return d;
      if (d.includes("/")) {
        const parts = d.split("/").map((p) => p.trim());
        if (parts.length === 3) {
          const mm = parts[0].padStart(2, "0");
          const dd = parts[1].padStart(2, "0");
          const yy = parts[2];
          return `${yy}-${mm}-${dd}`;
        }
      }
      return d;
    };

    const parseTimeVal = (t) => {
      if (!t) return t;
      const m = String(t).trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      if (m) {
        let hh = parseInt(m[1], 10) % 12;
        if (m[3].toUpperCase() === "PM") hh += 12;
        return `${String(hh).padStart(2, "0")}:${m[2]}`;
      }
      const m2 = String(t).trim().match(/(\d{1,2}):(\d{2})/);
      if (m2) return `${String(m2[1]).padStart(2, "0")}:${m2[2]}`;
      return t;
    };

    const resolvedFields = {
      date: normalizeDateVal(editForm.date || payload.date || existingAllocation?.date),
      startTime: parseTimeVal(editForm.startTime || payload.startTime || existingAllocation?.startTime),
      endTime: parseTimeVal(editForm.endTime || payload.endTime || existingAllocation?.endTime),
      venueId: editForm.venueId || payload.venueId || existingAllocation?.venueId,
      lecturerId: editForm.lecturerId || payload.lecturerId || existingAllocation?.lecturerId,
      sessionType: editForm.sessionType || payload.sessionType || existingAllocation?.sessionType || "Theory",
      courseId: editForm.courseId || payload.courseId || existingAllocation?.courseId,
    };

    payload.date = resolvedFields.date;
    payload.startTime = resolvedFields.startTime;
    payload.endTime = resolvedFields.endTime;
    payload.venueId = resolvedFields.venueId;
    payload.lecturerId = resolvedFields.lecturerId;
    payload.sessionType = resolvedFields.sessionType;
    payload.courseId = resolvedFields.courseId;

    // Debug: log state-derived values before DOM fallbacks
    try { console.log('[saveEdit] before DOM fallback - editForm:', editForm, 'payload:', payload); } catch (e) {}

    // DOM fallback: if time/date/select inputs are empty in state, read values from the specific edit panel
    try {
      const panel = document.querySelector('[data-alloc-edit]');
      if (panel) {
        if (!payload.startTime) {
          const el = panel.querySelector('input[name="alloc-start"]');
          if (el && el.value) payload.startTime = parseTimeVal(el.value);
        }
        if (!payload.endTime) {
          const el = panel.querySelector('input[name="alloc-end"]');
          if (el && el.value) payload.endTime = parseTimeVal(el.value);
        }
        if (!payload.date) {
          const el = panel.querySelector('input[name="alloc-date"]');
          if (el && el.value) payload.date = el.value;
        }
        if (!payload.venueId) {
          const el = panel.querySelector('select[name="alloc-venue"]');
          if (el && el.value) payload.venueId = el.value;
        }
        if (!payload.lecturerId) {
          const el = panel.querySelector('select[name="alloc-lecturer"]');
          if (el && el.value) payload.lecturerId = el.value;
        }
      }
    } catch (e) {}

    // Ensure payload fields are explicitly taken from sensible sources and record origin
    try {
      const panel = document.querySelector('[data-alloc-edit]');
      const domVals = {
        panel_start: panel?.querySelector('input[name="alloc-start"]')?.value,
        panel_end: panel?.querySelector('input[name="alloc-end"]')?.value,
        panel_date: panel?.querySelector('input[name="alloc-date"]')?.value,
        panel_venue: panel?.querySelector('select[name="alloc-venue"]')?.value,
        panel_lecturer: panel?.querySelector('select[name="alloc-lecturer"]')?.value,
      };

      const choose = (key) => {
        if (payload[key] !== undefined && payload[key] !== null && String(payload[key]).trim() !== "") return { val: payload[key], src: 'payload' };
        if (resolvedFields[key] !== undefined && resolvedFields[key] !== null && String(resolvedFields[key]).trim() !== "") return { val: resolvedFields[key], src: 'resolvedFields' };
        if (editForm && editForm[key] !== undefined && editForm[key] !== null && String(editForm[key]).trim() !== "") return { val: editForm[key], src: 'editForm' };
        const domKey = {
          startTime: 'panel_start', endTime: 'panel_end', date: 'panel_date', venueId: 'panel_venue', lecturerId: 'panel_lecturer'
        }[key];
        if (domVals[domKey]) return { val: domVals[domKey], src: 'dom' };
        return { val: undefined, src: 'none' };
      };

      const chosen = {
        date: choose('date'),
        startTime: choose('startTime'),
        endTime: choose('endTime'),
        venueId: choose('venueId'),
        lecturerId: choose('lecturerId'),
        sessionType: choose('sessionType'),
        courseId: choose('courseId'),
      };

      payload.date = normalizeDateVal(chosen.date.val);
      payload.startTime = parseTimeVal(chosen.startTime.val);
      payload.endTime = parseTimeVal(chosen.endTime.val);
      payload.venueId = chosen.venueId.val;
      payload.lecturerId = chosen.lecturerId.val;
      payload.sessionType = chosen.sessionType.val || payload.sessionType || existingAllocation?.sessionType || "Theory";
      payload.courseId = chosen.courseId.val || payload.courseId || existingAllocation?.courseId;

      try { console.log('[saveEdit] chosen sources:', chosen); } catch (e) {}
      try { setDebugLog({ editForm, payload, dom: domVals, chosen }); } catch (e) {}
    } catch (e) {}

    // Transparent missing-field check so user sees which input is empty
    const missing = [];
    if (!payload.venueId) missing.push("venue");
    if (!payload.lecturerId) missing.push("lecturer");
    if (!payload.date) missing.push("date");
    if (!payload.startTime) missing.push("start time");
    if (!payload.endTime) missing.push("end time");
    if (missing.length) { toast(`Missing: ${missing.join(", ")}`, "error"); return; }

    // Snap times to available SLOTS so the session appears in the grid
    const snapTimes = (start, end) => {
      if (!start || !end) return { start, end };
      const sMin = toMin(start);
      // try to match a slot by start time
      let slotIdx = SLOTS.findIndex((slot) => toMin(slot.label) === sMin);
      if (slotIdx < 0) {
        // find first slot where start fits into slot window
        slotIdx = SLOTS.findIndex((slot) => sMin >= toMin(slot.label) && sMin < toMin(slot.end));
      }
      if (slotIdx < 0) {
        // fallback to nearest slot start
        slotIdx = SLOTS.reduce((best, slot, idx) => Math.abs(toMin(slot.label) - sMin) < Math.abs(toMin(SLOTS[best].label) - sMin) ? idx : best, 0);
      }
      return { start: SLOTS[slotIdx].label, end: SLOTS[slotIdx].end };
    };

    const { startTime: snappedStart, endTime: snappedEnd } = snapTimes(payload.startTime, payload.endTime);
    payload.startTime = snappedStart;
    payload.endTime = snappedEnd;

    // Resolve courseId robustly: prefer form selection, then faculty-scoped allocation, then global allocations
    const courseId = payload.courseId || existingAllocation?.courseId || facultyAllocations.find((allocation) => allocation.id === editingAllocationId)?.courseId
      || db.allocations.find((allocation) => allocation.id === editingAllocationId)?.courseId;
    if (!courseId) {
      toast(`Unable to determine course for this allocation (id=${editingAllocationId}).`, "error");
      return;
    }

    const toValidate = { ...payload, courseId, lecturerId: payload.lecturerId, startTime: resolvedFields.startTime, endTime: resolvedFields.endTime, date: resolvedFields.date, venueId: resolvedFields.venueId };
    try { console.log('[saveEdit] about to validate:', toValidate); } catch (e) {}
    const skipCapacityCheck = Boolean(existingAllocation && existingAllocation.venueId === payload.venueId);
    const error = validateAllocation(db, toValidate, editingAllocationId, { skipCapacityCheck });
    try { console.log('[saveEdit] validateAllocation result:', error); } catch (e) {}
    if (error) {
      // add pre-validate diagnostics to debug panel
      try { setDebugLog((d) => ({ ...(d || {}), preValidate: { toValidate, dbCounts: { courses: db.courses.length, venues: db.venues.length, allocations: db.allocations.length } } })); } catch (e) {}
      if (error === "All fields are required.") {
        // Provide clearer diagnostics for the user
        toast(`Missing or invalid fields — date:${toValidate.date || '‹empty›'}, start:${toValidate.startTime || '‹empty›'}, end:${toValidate.endTime || '‹empty›'}, venue:${toValidate.venueId || '‹empty›'}, lecturer:${toValidate.lecturerId || '‹empty›'}`, "error");
      } else {
        toast(error, "error");
      }
      return;
    }
    // If editingAllocationId is falsy we are creating a new allocation
    if (!editingAllocationId) {
      const newAlloc = {
        id: nextId("a", db.allocations || []),
        courseId,
        facultyName: selectedFaculty,
        ...payload,
        generatedBy: "auto",
        published: false,
        createdBy: userId,
        createdAt: new Date().toISOString(),
      };
      const updatedAlloc = [...(db.allocations || []), newAlloc];
      setDb((current) => ({ ...current, allocations: updatedAlloc }));
      persistAutoAllocations({ ...db, allocations: updatedAlloc });
    } else {
      const updatedAlloc = db.allocations.map((allocation) => (
        allocation.id === editingAllocationId
          ? {
              ...allocation,
              ...payload,
              courseId,
              facultyName: allocation.facultyName || selectedFaculty,
              published: false,
              updatedAt: new Date().toISOString(),
            }
          : allocation
      ));
      setDb((current) => ({ ...current, allocations: updatedAlloc }));
      persistAutoAllocations({ ...db, allocations: updatedAlloc });
    }
    clearEdit();
    setDebugLog(null);
    setViewMode("view");
    toast("Timetable updated.", "success");
  };

  const publishTimetable = async () => {
    if (!selectedFaculty) {
      toast("Select a faculty first.", "error");
      return;
    }

    const allocationsToPublish = facultyAllocations.filter((allocation) => allocation.facultyName === selectedFaculty);
    if (!allocationsToPublish.length) {
      toast("Generate a timetable before publishing.", "error");
      return;
    }

    // Extract unique module codes from the selected allocations
    const moduleCodes = [...new Set(
      allocationsToPublish
        .map((allocation) => {
          const course = db.courses.find((c) => c.id === allocation.courseId);
          return course?.code;
        })
        .filter(Boolean)
    )];

    // Extract year suffixes from module codes (F05D, 115D, 216D, 316D)
    const yearSuffixes = [...new Set(
      moduleCodes
        .map((code) => {
          if (code.includes('F05D')) return 'F05D';
          if (code.includes('115D')) return '115D';
          if (code.includes('216D')) return '216D';
          if (code.includes('316D')) return '316D';
          return null;
        })
        .filter(Boolean)
    )];

    try {
      // Call backend API to publish timetable and create per-student notifications
      const response = await fetch('http://localhost:3001/api/admin/publish-timetable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleCodes,
          yearSuffixes,
          actorId: userId,
        }),
      });

      const contentType = response.headers.get('content-type');
      const isJson = contentType && contentType.includes('application/json');
      
      if (!response.ok) {
        let error = 'Unknown error';
        if (isJson) {
          const errorData = await response.json();
          error = errorData.error || errorData.detail || error;
        } else {
          error = `Server returned ${response.status}: ${response.statusText}`;
          const text = await response.text();
          if (text) error += ` - ${text.slice(0, 100)}`;
        }
        toast(`Publish failed: ${error}`, "error");
        return;
      }

      if (!isJson) {
        toast('Publish failed: Server returned invalid response format', "error");
        return;
      }

      const data = await response.json();
      toast(`Published timetable for ${selectedFaculty} — ${data.publishedCount} student(s) notified.`, "success");

      // Update local state to mark allocations as published
      setDb((current) => ({
        ...current,
        allocations: current.allocations.map((allocation) => (
          allocation.facultyName === selectedFaculty && allocation.generatedBy === "auto"
            ? { ...allocation, published: true, publishedAt: new Date().toISOString() }
            : allocation
        )),
      }));

      // Refresh from backend so notifications and enrollments reflect authoritative publish delivery.
      fetch(`${API_BASE}/api/db`)
        .then((r) => r.json())
        .then((payload) => setDb(normalizeAuthDb(payload)))
        .catch(() => {});
    } catch (error) {
      console.error('Publish error:', error);
      toast(`Publish failed: ${error.message}`, "error");
    }
  };

  const deleteTimetable = async () => {
    if (!selectedFaculty) {
      toast("Select a faculty first.", "error");
      return;
    }

    const facultyLabel = FACULTIES.find((faculty) => faculty.id === selectedFaculty)?.label || selectedFaculty;
    const summary = [facultyLabel, selectedYearOfStudy ? `Year ${selectedYearOfStudy}` : "all years", selectedSemesterType ? selectedSemesterType : "all semesters"].join(" · ");

    setConfirmDialog({
      title: "Delete timetable?",
      message: "This will remove the current timetable allocations for the selected context and let you start afresh.",
      meta: summary,
      confirmLabel: "Delete timetable",
      onConfirm: async () => {
      const response = await fetch(`${API_BASE}/api/admin/timetable`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facultyId: selectedFaculty,
          yearOfStudy: selectedYearOfStudy || "",
          semesterType: selectedSemesterType || "",
        }),
      });

      const contentType = response.headers.get("content-type");
      const isJson = contentType && contentType.includes("application/json");

      if (!response.ok) {
        let error = "Unknown error";
        if (isJson) {
          const errorData = await response.json();
          error = errorData.error || errorData.detail || error;
        } else {
          error = `Server returned ${response.status}: ${response.statusText}`;
          const text = await response.text();
          if (text) error += ` - ${text.slice(0, 100)}`;
        }
        toast(`Delete failed: ${error}`, "error");
        return;
      }

      if (!isJson) {
        toast("Delete failed: Server returned invalid response format", "error");
        return;
      }

      const data = await response.json();

      try {
        const stored = JSON.parse(localStorage.getItem(PERSIST_KEY) || "null");
        if (Array.isArray(stored)) {
          const remainingStored = stored.filter((allocation) => {
            const course = db.courses.find((entry) => entry.id === allocation.courseId);
            const allocationFaculty = String(allocation?.facultyName || allocation?.facultyId || "").trim();
            const courseFaculty = getCourseFaculty(course);
            const matchesFaculty = courseFaculty === selectedFaculty || allocationFaculty === selectedFaculty;
            const matchesYear = !selectedYearOfStudy || String(course?.yearOfStudy || allocation?.yearOfStudy || "").trim().toUpperCase() === selectedYearOfStudy;
            const matchesSemester = !selectedSemesterType || allocationSemesterMatchesSelection(allocation, selectedSemesterType);
            return !(matchesFaculty && matchesYear && matchesSemester);
          });
          localStorage.setItem(PERSIST_KEY, JSON.stringify(remainingStored));
        }
      } catch (e) {
        // ignore localStorage errors
      }

      setDb((current) => ({
        ...current,
        allocations: (current.allocations || []).filter((allocation) => {
          const course = current.courses.find((entry) => entry.id === allocation.courseId);
          const allocationFaculty = String(allocation?.facultyName || allocation?.facultyId || "").trim();
          const courseFaculty = getCourseFaculty(course);
          const matchesFaculty = courseFaculty === selectedFaculty || allocationFaculty === selectedFaculty;
          const matchesYear = !selectedYearOfStudy || String(course?.yearOfStudy || allocation?.yearOfStudy || "").trim().toUpperCase() === selectedYearOfStudy;
          const matchesSemester = !selectedSemesterType || allocationSemesterMatchesSelection(allocation, selectedSemesterType);
          return !(matchesFaculty && matchesYear && matchesSemester);
        }),
      }));

      clearEdit();
      setDebugLog(null);
      setGenWarnings([]);
      setGenFailedSessions([]);
      setGenRecommendations([]);
      setGenMetrics(null);
      setGenStage("");
      setViewMode("view");

      toast(`Deleted ${data.deletedCount ?? 0} timetable session(s).`, "success");
    },
    });
  };

  // Filter allocations based on current filter selections for display
  const displayAllocations = useMemo(() => {
    return mergedFacultyAllocations.filter((allocation) => {
      // Filter by Year of Study if selected
      if (selectedYearOfStudy) {
        const course = db.courses?.find((c) => c.id === allocation.courseId);
        const courseYear = String(course?.yearOfStudy || "");
        if (courseYear !== String(selectedYearOfStudy)) return false;
      }

      // Filter by Course if selected
      if (selectedCourseId) {
        const course = db.courses?.find((c) => c.id === allocation.courseId);
        if (!course) return false;
        // Check if this course belongs to the selected academic course by comparing academicCourseId
        if (String(course.academicCourseId || "") !== String(selectedCourseId)) return false;
      }

      // Filter by Semester Type if selected
      if (selectedSemesterType) {
        if (!allocationSemesterMatchesSelection(allocation, selectedSemesterType)) return false;
      }

      return true;
    });
  }, [mergedFacultyAllocations, selectedYearOfStudy, selectedCourseId, selectedSemesterType, db.courses, db.academicCourses]);

  const timetableByDay = useMemo(() => {
    const dayRows = DAYS.map((day, dayIndex) => {
      const date = weekDates[dayIndex];
      const dayAllocations = displayAllocations
        .filter((allocation) => allocation?.date === date)
        .map((allocation) => ({
          allocation,
          startIndex: SLOTS.findIndex((slot) => overlaps(slot.label, slot.end, allocation.startTime, allocation.endTime)),
          span: getAllocationSpan(allocation),
        }))
        .filter((entry) => entry.startIndex >= 0)
        .sort((a, b) => a.startIndex - b.startIndex || b.span - a.span);

      const lanes = [];
      dayAllocations.forEach((entry) => {
        const entryEnd = entry.startIndex + entry.span;
        let placed = false;
        for (let i = 0; i < lanes.length; i += 1) {
          const lane = lanes[i];
          const collides = lane.some((existing) => {
            const existingEnd = existing.startIndex + existing.span;
            return entry.startIndex < existingEnd && existing.startIndex < entryEnd;
          });
          if (!collides) {
            lane.push(entry);
            placed = true;
            break;
          }
        }
        if (!placed) lanes.push([entry]);
      });

      return {
        day,
        date,
        lanes: lanes.length ? lanes : [[]],
      };
    });

    return dayRows;
  }, [mergedFacultyAllocations, weekDates]);

  const moduleColorByCourseId = useMemo(() => {
    const palette = ["#1d4ed8", "#0f766e", "#b45309", "#7c3aed", "#be123c", "#166534", "#0e7490", "#9a3412"];
    const map = new Map();
    facultyCourses.forEach((course, index) => {
      map.set(course.id, palette[index % palette.length]);
    });
    return map;
  }, [facultyCourses]);

  const downloadTimetablePdf = async () => {
    if (!selectedFaculty) {
      toast("Select a faculty first.", "error");
      return;
    }

    const facultyLabel = FACULTIES.find((faculty) => faculty.id === selectedFaculty)?.label || selectedFaculty;
    const generatedOn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
    const academicYear = String(new Date().getFullYear());

    const sessionTypeColors = {
      Theory: [217, 234, 255],
      Practical: [214, 245, 214],
      Tutorial: [255, 245, 204],
      Exam: [255, 218, 218],
      Other: [233, 233, 233],
    };

    const getSessionType = (allocation) => {
      const rawType = String(allocation?.sessionType || allocation?.session || allocation?.type || "").trim();
      if (rawType) return rawType;
      const course = db.courses.find((entry) => entry.id === allocation?.courseId);
      if (course?.requiresLab) return "Practical";
      return "Theory";
    };

    const getShortSessionType = (sessionType) => {
      const normalized = String(sessionType || "Other").toLowerCase();
      if (normalized.includes("practical")) return "(P)";
      if (normalized.includes("tutorial")) return "(U)";
      if (normalized.includes("exam")) return "(E)";
      if (normalized.includes("theory")) return "(T)";
      return "(O)";
    };

    const getSessionColor = (sessionType) => {
      const normalized = String(sessionType || "Other").toLowerCase();
      if (normalized.includes("practical")) return sessionTypeColors.Practical;
      if (normalized.includes("tutorial")) return sessionTypeColors.Tutorial;
      if (normalized.includes("exam")) return sessionTypeColors.Exam;
      if (normalized.includes("theory")) return sessionTypeColors.Theory;
      return sessionTypeColors.Other;
    };

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const pageMargin = 4;
    const headerTop = 6;
    const headerBlockHeight = 20;
    const footerHeight = 8;
    const gridHeaderHeight = 7;
    const dayLabelWidth = 10;
    const slotLabels = SLOTS;
    const referenceColumns = 2;

    const facultyAllocationsAll = mergedFacultyAllocations;
    const academicCatalog = (db.academicCourses && db.academicCourses.length) ? db.academicCourses : ACADEMIC_COURSES;
    const selectedCourseLabel = selectedCourseId ? (academicCatalog.find((ac) => ac.id === selectedCourseId)?.name || selectedCourseId) : "";
    const referenceCourses = [...new Map(facultyAllocationsAll
      .map((allocation) => db.courses.find((course) => course.id === allocation.courseId))
      .filter(Boolean)
      .map((course) => [course.id, course]))
      .values()]
      .sort((a, b) => String(a.code || "").localeCompare(String(b.code || "")));

    const buildDayRows = (allocations) => DAYS.map((day, dayIndex) => {
      const dayDate = weekDates[dayIndex];
      const dayEntries = allocations
        .filter((allocation) => allocation?.date === dayDate)
        .map((allocation) => {
          const startIndex = slotLabels.findIndex((slot) => {
            const slotStart = toMin(slot.label);
            const slotEnd = toMin(slot.end);
            const allocationStart = toMin(allocation.startTime);
            return allocationStart >= slotStart && allocationStart < slotEnd;
          });
          return {
            allocation,
            startIndex,
            span: Math.max(1, Math.min(slotLabels.length, getAllocationSpan(allocation))),
          };
        })
        .filter((entry) => entry.startIndex >= 0)
        .sort((a, b) => a.startIndex - b.startIndex || b.span - a.span);

      const lanes = [];
      for (const entry of dayEntries) {
        let placed = false;
        for (const lane of lanes) {
          const laneEnd = lane.reduce((maxEnd, existing) => Math.max(maxEnd, existing.startIndex + existing.span), 0);
          if (entry.startIndex >= laneEnd) {
            lane.push(entry);
            placed = true;
            break;
          }
        }
        if (!placed) lanes.push([entry]);
      }

      return {
        day,
        shortDay: DAY_SHORT[dayIndex] || day.slice(0, 3),
        date: dayDate,
        lanes: lanes.length ? lanes : [[]],
      };
    });

    const fitTextLine = (doc, text, maxWidth, maxSize = 10, minSize = 8) => {
      let size = maxSize;
      while (size >= minSize) {
        doc.setFontSize(size);
        if (doc.getTextWidth(String(text || "")) <= maxWidth) return { size, text: String(text || "") };
        size -= 0.2;
      }
      doc.setFontSize(minSize);
      const base = String(text || "");
      let clipped = base;
      while (clipped.length > 0 && doc.getTextWidth(`${clipped}…`) > maxWidth) {
        clipped = clipped.slice(0, -1);
      }
      return { size: minSize, text: clipped ? `${clipped}…` : "" };
    };

    try {
      setGenerating(true);
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const contentWidth = pageWidth - (pageMargin * 2);
      const slotWidth = (contentWidth - dayLabelWidth) / slotLabels.length;
      const dayRows = buildDayRows(facultyAllocationsAll);
      const totalLanes = Math.max(1, dayRows.reduce((sum, row) => sum + row.lanes.length, 0));
      const referenceRows = Math.max(1, Math.ceil(referenceCourses.length / referenceColumns));
      const referenceAreaHeight = 18 + (referenceRows * 3.8);
      const availableForGrid = pageHeight - headerBlockHeight - referenceAreaHeight - footerHeight - 8;
      const laneHeight = clamp(Math.floor((availableForGrid / totalLanes) * 10) / 10, 7, 11);
      const gridRowHeaderHeight = gridHeaderHeight;
      const headerExtra = selectedCourseLabel ? 8 : 2;
      const gridTop = headerBlockHeight + headerExtra;
      let currentY = gridTop;

      const drawHeader = () => {
        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(15);
        doc.text("LabSync Academic Timetable", pageWidth / 2, headerTop, { align: "center" });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2);
        const leftInfoX = pageMargin;
        const rightInfoX = pageWidth / 2 + 4;
        const infoY1 = headerTop + 6;
        const infoY2 = headerTop + 11;
        const infoY3 = headerTop + 16;
        doc.text(`Faculty: ${facultyLabel}`, leftInfoX, infoY1);
        doc.text(`Year: ${selectedYearOfStudy || "All Years"}`, leftInfoX, infoY2);
        doc.text(`Semester: ${selectedSemesterType || "All Semesters"}`, leftInfoX, infoY3);
        doc.text(`Academic Year: ${academicYear}`, rightInfoX, infoY1);
        doc.text(`Generated On: ${generatedOn}`, rightInfoX, infoY2);
        if (selectedCourseLabel) {
          const courseLabelY = infoY3 + 5;
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9.2);
          doc.text(`Academic Course: ${selectedCourseLabel}`, pageWidth - pageMargin, courseLabelY, { align: "right" });
        }
      };

      const drawGridHeader = (y) => {
        doc.setFillColor(30, 64, 175);
        doc.setDrawColor(120, 120, 120);
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);

        doc.rect(pageMargin, y, dayLabelWidth, gridRowHeaderHeight, "F");
        doc.text("Day", pageMargin + (dayLabelWidth / 2), y + 3.8, { align: "center" });

        slotLabels.forEach((slot, index) => {
          const x = pageMargin + dayLabelWidth + (index * slotWidth);
          doc.setFillColor(245, 247, 250);
          doc.setTextColor(35, 35, 35);
          doc.rect(x, y, slotWidth, gridRowHeaderHeight, "FD");
          doc.text(`${slot.label.replace(":", "h")} - ${slot.end.replace(":", "h")}`, x + (slotWidth / 2), y + 4.6, { align: "center" });
        });
      };


      const drawCellBlock = (x, y, width, height, allocation, course, venue) => {
        const sessionType = getSessionType(allocation);
        const color = getSessionColor(sessionType);
        doc.setFillColor(...color);
        doc.setDrawColor(135, 135, 135);
        doc.rect(x, y, width, height, "FD");

        const contentWidth = width - 2.2;
        const lines = [
          course.code || allocation.courseId || "—",
          formatGroupLabel(Array.isArray(allocation.groupNames) && allocation.groupNames.length > 0 ? allocation.groupNames : allocation.groupName, allocation.groupName || "Group"),
          venue.name || "TBA",
        ];

        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "bold");
        const codeFit = fitTextLine(doc, lines[0], contentWidth, 8, 7);
        doc.setFontSize(codeFit.size);
        doc.text(codeFit.text, x + (width / 2), y + 3.5, { align: "center" });

        doc.setFont("helvetica", "normal");
        const groupFit = fitTextLine(doc, lines[1], contentWidth, 7, 6.5);
        doc.setFontSize(groupFit.size);
        doc.text(groupFit.text, x + (width / 2), y + 6.0, { align: "center" });

        const venueFit = fitTextLine(doc, lines[2], contentWidth, 7, 6.5);
        doc.setFontSize(venueFit.size);
        doc.text(venueFit.text, x + (width / 2), y + 8.0, { align: "center" });
      };

      const drawEmptyCell = (x, y, width, height) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(190, 190, 190);
        doc.rect(x, y, width, height, "S");
      };

      const renderTimetableGrid = () => {
        drawGridHeader(currentY);
        currentY += gridRowHeaderHeight;

        dayRows.forEach((dayRow) => {
          const dayHeight = dayRow.lanes.length * laneHeight;
          const dayTop = currentY;

          doc.setFillColor(247, 248, 250);
          doc.setDrawColor(160, 160, 160);
          doc.rect(pageMargin, dayTop, dayLabelWidth, dayHeight, "FD");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.5);
          doc.setTextColor(0, 0, 0);
          doc.text(dayRow.shortDay, pageMargin + (dayLabelWidth / 2), dayTop + (dayHeight / 2) + 1, { align: "center" });

          dayRow.lanes.forEach((lane) => {
            const laneTop = currentY;
            const laneEntries = [...lane].sort((a, b) => a.startIndex - b.startIndex);
            let cursor = 0;

            if (laneEntries.length === 0) {
              for (let slotIndex = 0; slotIndex < slotLabels.length; slotIndex += 1) {
                const x = pageMargin + dayLabelWidth + (slotIndex * slotWidth);
                drawEmptyCell(x, laneTop, slotWidth, laneHeight);
              }
              currentY += laneHeight;
              return;
            }

            laneEntries.forEach((entry) => {
              while (cursor < entry.startIndex) {
                const x = pageMargin + dayLabelWidth + (cursor * slotWidth);
                drawEmptyCell(x, laneTop, slotWidth, laneHeight);
                cursor += 1;
              }

              const allocation = entry.allocation;
              const course = db.courses.find((courseEntry) => courseEntry.id === allocation.courseId) || {};
              const venue = db.venues.find((venueEntry) => venueEntry.id === allocation.venueId) || {};
              const blockWidth = slotWidth * entry.span;
              const blockX = pageMargin + dayLabelWidth + (entry.startIndex * slotWidth);
              drawCellBlock(blockX, laneTop, blockWidth, laneHeight, allocation, course, venue);

              cursor = entry.startIndex + entry.span;
            });

            while (cursor < slotLabels.length) {
              const x = pageMargin + dayLabelWidth + (cursor * slotWidth);
              drawEmptyCell(x, laneTop, slotWidth, laneHeight);
              cursor += 1;
            }

            currentY += laneHeight;
          });
        });
      };

      const renderReferenceSections = () => {
        const startY = Math.min(currentY + 4, pageHeight - footerHeight - 42);
        let y = startY;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
        doc.text("Legend", pageMargin, y);
        y += 3.5;

        const legendItems = [
          ["Theory", sessionTypeColors.Theory],
          ["Practical", sessionTypeColors.Practical],
          ["Tutorial", sessionTypeColors.Tutorial],
          ["Exam", sessionTypeColors.Exam],
          ["Other", sessionTypeColors.Other],
        ];

        const legendGap = 2.4;
        const legendBox = 4.2;
        const legendItemWidth = (contentWidth - (legendGap * (legendItems.length - 1))) / legendItems.length;
        legendItems.forEach(([label, color], index) => {
          const x = pageMargin + (index * (legendItemWidth + legendGap));
          doc.setFillColor(...color);
          doc.setDrawColor(130, 130, 130);
          doc.rect(x, y, legendBox, legendBox, "FD");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.text(label, x + legendBox + 1.4, y + 3.1);
        });

        y += 8;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text("Module Reference", pageMargin, y);
        y += 3.5;

        const refColumnWidth = (contentWidth - 4) / referenceColumns;
        const refRowHeight = 4.2;
        for (let rowIndex = 0; rowIndex < referenceRows; rowIndex += 1) {
          const leftCourse = referenceCourses[rowIndex];
          const rightCourse = referenceCourses[rowIndex + referenceRows];

          const drawReferenceCell = (course, columnIndex) => {
            const x = pageMargin + (columnIndex * (refColumnWidth + 2));
            doc.setDrawColor(210, 210, 210);
            doc.rect(x, y, refColumnWidth, refRowHeight);
            if (!course) return;
            const text = `${course.code || "—"} = ${course.name || "Module"}`;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            const wrapped = doc.splitTextToSize(text, refColumnWidth - 2.2);
            doc.text(wrapped.slice(0, 1), x + 1.1, y + 2.9);
          };

          drawReferenceCell(leftCourse, 0);
          if (referenceColumns > 1) {
            drawReferenceCell(rightCourse, 1);
          }

          y += refRowHeight;
          if (y > pageHeight - footerHeight - 10) break;
        }

        const summaryY = pageHeight - footerHeight - 9;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`Sessions: ${facultyAllocationsAll.length}   |   Modules: ${referenceCourses.length}   |   Days: 5`, pageMargin, summaryY);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text("Generated by LabSync", pageMargin, pageHeight - 4);
        doc.text("Page 1 of 1", pageWidth - pageMargin, pageHeight - 4, { align: "right" });
      };

      drawHeader();
      renderTimetableGrid();
      renderReferenceSections();

      doc.save(`${selectedFaculty.replace(/\s+/g, "_")}_timetable.pdf`);
    } catch (err) {
      console.error("Export error:", err);
      toast("Failed to export timetable PDF.", "error");
    } finally {
      setGenerating(false);
      setGenStage("");
    }
  };

  const editingAllocation = facultyAllocations.find((allocation) => allocation.id === editingAllocationId) || null;
  const facultyCount = mergedFacultyAllocations.length;

  return (
    <>
      <div className="panel">
        <div className="panel-row">
          <h3>Faculties ({facultyNames.length})</h3>
        </div>
        {facultyNames.length === 0 ? (
          <p style={{ color: "var(--muted)", fontStyle: "italic" }}>No faculties available yet. Add modules with faculty names first.</p>
        ) : (
          <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap" }}>
            {facultyNames.map((facultyId) => {
              const faculty = FACULTIES.find((f) => f.id === facultyId);
              const moduleCount = db.courses.filter((course) => getCourseFaculty(course) === facultyId).length;
              const isActive = facultyId === selectedFaculty;
              return (
                <button
                  key={facultyId}
                  className={`btn ${isActive ? "btn-blue" : "btn-outline"}`}
                  style={{ borderRadius: 999, minWidth: 110 }}
                  onClick={() => {
                    setSelectedFaculty(facultyId);
                    setSelectedCourseId("");
                    setSelectedYearOfStudy("");
                    setSelectedSemesterType("");
                    clearEdit();
                    setViewMode("view");
                  }}
                >
                  {faculty?.label} ({moduleCount})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedFaculty ? (
        <>
          <div className="panel" style={{ marginTop: 0, background: "#f8fbff" }}>
            <h4 style={{ marginBottom: ".35rem" }}>{FACULTIES.find((f) => f.id === selectedFaculty)?.label}</h4>
            <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Generate, review, edit, and publish the timetable for this faculty only.</p>
            {selectedCourseId && (() => {
              const ac = (db.academicCourses && db.academicCourses.length ? db.academicCourses : ACADEMIC_COURSES).find((c) => c.id === selectedCourseId);
              return (
                <div style={{ marginTop: ".45rem" }}>
                  <span style={{ background: "#fff", padding: "6px 10px", borderRadius: 8, boxShadow: "0 6px 18px rgba(11,42,92,0.06)", fontWeight:700, fontSize:12 }}>{(ac?.code ? `${ac.code} — ` : "") + (ac?.name || ac?.title || ac?.code)}</span>
                </div>
              );
            })()}
          </div>

          <div className="panel-row" style={{ marginTop: "1rem", marginBottom: ".5rem" }}>
            <h3>{FACULTIES.find((f) => f.id === selectedFaculty)?.label} Timetable</h3>
            <div style={{ color: "var(--muted)", fontSize: ".85rem" }}>{facultyCount} session{facultyCount === 1 ? "" : "s"}</div>
          </div>

          <div className="panel" style={{ marginTop: 0 }}>
            <div className="form-grid" style={{ gridTemplateColumns: "1fr 1fr 1fr auto" }}>
              <select value={selectedYearOfStudy} onChange={(e) => setSelectedYearOfStudy(e.target.value)}>
                <option value="">Select Year of Study</option>
                {YEAR_OF_STUDY_OPTIONS.map((yearOption) => (
                  <option key={yearOption.value} value={yearOption.value}>{yearOption.label}</option>
                ))}
              </select>
              <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
                <option value="">Select course</option>
                {facultyAcademicCourses.map((ac) => (
                  <option key={ac.id} value={ac.id}>{(ac.code ? `${ac.code} — ` : "") + (ac.name || ac.title || ac.code)}</option>
                ))}
              </select>
              <select value={selectedSemesterType} onChange={(e) => setSelectedSemesterType(e.target.value)}>
                <option value="">Select Semester Type</option>
                {SEMESTER_TYPE_OPTIONS.map((semesterOption) => (
                  <option key={semesterOption.value} value={semesterOption.value}>{semesterOption.label}</option>
                ))}
              </select>
              <button className="btn btn-blue" onClick={generateTimetable} disabled={generating}>
                {generating && <span className="spinner" style={{ marginRight: ".45rem" }} />}
                {generating ? "Generating..." : "Generate"}
              </button>
            </div>
            <p style={{ color: "var(--muted)", fontSize: ".82rem", marginTop: ".55rem" }}>
              Timetable generation uses the selected Faculty, Year of Study, and Semester Type to include only matching modules.
            </p>
            {generating && (
              <div style={{ marginTop: ".6rem", color: "var(--ink)", fontSize: ".84rem", display: "flex", alignItems: "center", gap: ".45rem" }}>
                <span className="spinner" />
                <span>{genStage || "Generating timetable..."}</span>
              </div>
            )}
            {!generating && genWarnings.length > 0 && (
              <div style={{ marginTop: ".6rem", background: "#fff7ed", border: "1px solid #fdba74", borderRadius: 10, padding: ".55rem .7rem" }}>
                <strong style={{ color: "#9a3412", fontSize: ".8rem" }}>Generation warnings</strong>
                <ul style={{ margin: ".4rem 0 0 1rem", color: "#7c2d12", fontSize: ".8rem", lineHeight: 1.4 }}>
                  {genWarnings.slice(0, 5).map((warning, idx) => <li key={`${warning}-${idx}`}>{warning}</li>)}
                  {genWarnings.length > 5 && <li>+{genWarnings.length - 5} more...</li>}
                </ul>
              </div>
            )}
            {!generating && genRecommendations.length > 0 && (
              <div style={{ marginTop: ".6rem", background: "#eef2ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: ".55rem .7rem" }}>
                <strong style={{ color: "#1e3a8a", fontSize: ".8rem" }}>Recommendations</strong>
                <ul style={{ margin: ".4rem 0 0 1rem", color: "#1e293b", fontSize: ".8rem", lineHeight: 1.4 }}>
                  {genRecommendations.map((rec, idx) => <li key={`rec-${idx}`}>{rec.message}</li>)}
                </ul>
              </div>
            )}
            {!generating && genMetrics && (
              <div style={{ marginTop: ".6rem", background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: ".55rem .7rem", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: ".45rem .9rem" }}>
                <strong style={{ color: "#166534", fontSize: ".8rem", gridColumn: "1 / -1" }}>Timetable quality</strong>
                <div style={{ fontSize: ".78rem", color: "#14532d" }}>Overall: {genMetrics.overall ?? 100}/100</div>
                <div style={{ fontSize: ".78rem", color: "#14532d" }}>Conflict-free: {genMetrics.conflictFreePercentage ?? 100}%</div>
                <div style={{ fontSize: ".78rem", color: "#14532d" }}>Lecturer satisfaction: {genMetrics.lecturerSatisfaction ?? 100}%</div>
                <div style={{ fontSize: ".78rem", color: "#14532d" }}>Venue efficiency: {genMetrics.venueEfficiency ?? 100}%</div>
                <div style={{ fontSize: ".78rem", color: "#14532d" }}>Student convenience: {genMetrics.studentConvenience ?? 100}%</div>
              </div>
            )}
          </div>

          {facultyCount === 0 ? (
            <p style={{ color: "var(--muted)", fontStyle: "italic" }}>No timetable generated yet. Click Generate to build the timetable automatically.</p>
          ) : displayAllocations.length === 0 ? (
            <p style={{ color: "var(--muted)", fontStyle: "italic" }}>No allocations match the selected filters. Try adjusting your filter selections.</p>
          ) : (
            <div className="table-wrap timetable-grid-wrap" ref={timetableExportRef}>
              <table className="timetable-grid-table">
                <thead>
                  <tr>
                    <th>Day / Time</th>
                    {SLOTS.map((slot) => <th key={slot.label}>{slot.label.replace(":", "h")} - {slot.end.replace(":", "h")}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {timetableByDay.map((dayEntry) => (
                    dayEntry.lanes.map((lane, laneIndex) => (
                      <tr key={`${dayEntry.day}-${laneIndex}`} data-day={dayEntry.day} data-lane={laneIndex}>
                        {laneIndex === 0 && (
                          <td rowSpan={dayEntry.lanes.length} style={{ whiteSpace: "nowrap", fontWeight: 700, verticalAlign: "top", background: "#f8fbff" }}>
                            {dayEntry.day}
                          </td>
                        )}
                        {(() => {
                          const cells = [];
                          let cursor = 0;
                          const sortedLane = [...lane].sort((a, b) => a.startIndex - b.startIndex);

                          sortedLane.forEach((entry) => {
                            if (entry.startIndex > cursor) {
                              cells.push(<td key={`gap-${dayEntry.day}-${laneIndex}-${cursor}`} colSpan={entry.startIndex - cursor} style={{ background: "transparent" }} />);
                            }

                            const allocation = entry.allocation;
                            const course = db.courses.find((x) => x.id === allocation.courseId);
                            const venue = db.venues.find((x) => x.id === allocation.venueId);
                            const lecturer = db.users.find((x) => x.id === allocation.lecturerId);
                            const isEditing = editingAllocationId === allocation.id;
                            const isConflictFocused = conflictFocusSet.has(allocation.id);
                            const moduleColor = moduleColorByCourseId.get(allocation.courseId) || "#94a3b8";
                            const groupLabels = Array.isArray(allocation.groupNames) && allocation.groupNames.length > 0
                              ? allocation.groupNames
                              : [allocation.groupName || "Group"];
                            const groupText = formatGroupLabel(groupLabels, allocation.groupName || "Group");
                            const lecturerLabel = lecturer?.name || "Lecturer TBA";
                            const lecturerShort = lecturerLabel.split(" ").slice(0, 2).join(" ");
                            const sessionTypeLabel = allocation.sessionType || (course?.requiresLab ? "Practical" : "Theory");
                            const sessionTone = sessionTypeLabel === "Practical" ? "practical" : "theory";
                            const cardStyle = buildTimetableCardStyle(moduleColor, sessionTone, isConflictFocused);

                            cells.push(
                              <td key={allocation.id} colSpan={entry.span}>
                                <div
                                  className="timetable-session-card"
                                  style={{
                                    margin: 0,
                                    ...cardStyle,
                                  }}
                                  title={`${course?.code || allocation.courseId} • ${course?.name || ""} • ${groupText} • ${venue?.name || "—"} • ${allocation.startTime}–${allocation.endTime}`}
                                >
                                  <div className="timetable-session-top">
                                    <strong title={course?.code || allocation.courseId}>{course?.code || allocation.courseId}</strong>
                                    <div className="timetable-session-badges">
                                      <span className={`timetable-session-badge ${sessionTypeLabel === "Practical" ? "badge-practical" : "badge-theory"}`}>{sessionTypeLabel}</span>
                                      {groupLabels.length > 1 && <span className="timetable-session-badge badge-shared">Shared</span>}
                                    </div>
                                  </div>
                                  <div className="timetable-session-middle">
                                    <div className="timetable-session-name" title={course?.name || allocation.courseName || ""}>{course?.name || allocation.courseName || "Module"}</div>
                                    <div className="timetable-session-group" title={groupText}>{groupText}</div>
                                  </div>
                                  <div className="timetable-session-bottom">
                                    <span className="timetable-session-line" title={venue?.name || "Venue TBA"}>{venue?.name || "Venue TBA"}</span>
                                    <span className="timetable-session-lecturer" title={lecturerLabel}>{lecturerShort}</span>
                                    <span className="timetable-session-time">{allocation.startTime}–{allocation.endTime}</span>
                                  </div>
                                  {viewMode === "edit" && (
                                    <button className="btn btn-outline btn-sm" style={{ marginTop: ".55rem" }} onClick={() => startEdit(allocation)}>Edit</button>
                                  )}
                                  {allocation.published && <span className="badge badge-green" style={{ marginTop: ".45rem" }}>Published</span>}
                                  {isConflictFocused && <span className="badge badge-rose" style={{ marginTop: ".45rem" }}>Conflict</span>}
                                  {isEditing && <span className="badge badge-amber" style={{ marginTop: ".45rem" }}>Selected for edit</span>}
                                </div>
                              </td>
                            );
                            cursor = entry.startIndex + entry.span;
                          });

                          if (cursor < SLOTS.length) {
                            cells.push(<td key={`tail-${dayEntry.day}-${laneIndex}-${cursor}`} colSpan={SLOTS.length - cursor} style={{ background: "transparent" }} />);
                          }

                          return cells;
                        })()}
                      </tr>
                    ))
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="alloc-toolbar" style={{ marginTop: ".9rem" }}>
            <div className="alloc-toolbar-group alloc-toolbar-actions">
              <button className="btn btn-slate" onClick={() => setViewMode("edit")} disabled={!facultyCount}>Edit</button>
              <button className="btn btn-indigo" onClick={generateTimetable} disabled={generating}>Regenerate</button>
              <button className="btn btn-teal" onClick={publishTimetable} disabled={!facultyCount}>Publish</button>
              <button className="btn btn-danger" onClick={deleteTimetable} disabled={!facultyCount || generating}>Delete Timetable</button>
              <button className="btn btn-blue" onClick={() => { setAddModalOpen(true); setFormValidationErrors([]); }}>Add Class</button>
            </div>

            <div className="alloc-toolbar-group alloc-toolbar-export">
              <span className="alloc-export-label">Export</span>
              <button className="btn btn-green" onClick={downloadTimetablePdf} disabled={!facultyCount || generating}>Download PDF</button>
            </div>
          </div>

          {/* Add Class Modal */}
          {addModalOpen && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}>
              <div style={{ width: 980, maxWidth: '96%', maxHeight: '92vh', overflow: 'auto', background: 'var(--white)', borderRadius: 16, padding: 20, boxShadow: '0 18px 60px rgba(11,42,92,0.14)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Add Class</h3>
                    <div style={{ color: 'var(--muted)', fontSize: '.85rem', marginTop: 4 }}>
                      Context: {selectedFaculty || 'Faculty'} · Year {selectedYearOfStudy || '—'} · Semester {selectedSemesterType || '—'}
                    </div>
                  </div>
                  <button className="btn btn-outline btn-sm" onClick={() => { setAddModalOpen(false); }}>Close</button>
                </div>

                <div className="panel" style={{ marginBottom: 14, background: 'linear-gradient(180deg, #f8fffd 0%, #f1fbf8 100%)' }}>
                  <div className="panel-row" style={{ marginBottom: 12 }}>
                    <h3 style={{ margin: 0 }}>Unallocated Classes Remaining</h3>
                    <span className="badge badge-teal">{visibleModules.length} modules with remaining hours</span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Module Code</th>
                          <th>Module Name</th>
                          <th>Group</th>
                          <th>Required Hours</th>
                          <th>Allocated Hours</th>
                          <th>Remaining Hours</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleModules.length ? visibleModules.map((entry) => {
                          const visibleGroupSummaries = entry.groupSummaries.filter((group) => group.remainingHours > 0);
                          return (
                            <Fragment key={entry.course.id}>
                              {visibleGroupSummaries.length ? visibleGroupSummaries.map((group, index) => (
                                <tr key={`${entry.course.id}-${group.id}`}>
                                  {index === 0 ? <td rowSpan={visibleGroupSummaries.length}>{entry.course.code}</td> : null}
                                  {index === 0 ? <td rowSpan={visibleGroupSummaries.length}>{entry.course.name}</td> : null}
                                  <td>{group.groupName}</td>
                                  <td>{group.requiredHours}</td>
                                  <td>{group.allocatedHours.toFixed(1)}</td>
                                  <td>{group.remainingHours.toFixed(1)}</td>
                                </tr>
                              )) : (
                                <tr>
                                  <td>{entry.course.code}</td>
                                  <td>{entry.course.name}</td>
                                  <td colSpan="4" style={{ color: 'var(--muted)', fontStyle: 'italic' }}>
                                    No remaining group hours for this module.
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        }) : (
                          <tr><td colSpan="6" style={{ color: 'var(--muted)', fontStyle: 'italic' }}>No unallocated classes remain for the current timetable context.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {(formValidationErrors.length > 0 || addClassErrors.length > 0) && (
                  <div className="conflict-card" style={{ marginBottom: 14 }}>
                    <h4>Scheduling conflicts</h4>
                    <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                      {(formValidationErrors.length > 0 ? formValidationErrors : addClassErrors).map((e, idx) => <li key={idx} style={{ color: 'var(--rose)', marginBottom: 4 }}>{e}</li>)}
                    </ul>
                  </div>
                )}

                <div className="form-grid">
                  <div className="field form-full">
                    <label>Module Code</label>
                    <select value={addForm.courseId} onChange={(e) => {
                      const nextCourseId = e.target.value;
                      const nextCourse = db.courses.find((course) => course.id === nextCourseId) || null;
                      const nextGroupOptions = getCourseGroups(nextCourse);
                      setAddForm((current) => ({
                        ...current,
                        courseId: nextCourseId,
                        groupIds: [],
                        lecturerId: nextCourse?.lecturerId || current.lecturerId,
                        venueId: '',
                      }));
                    }}>
                      <option value="">Select module</option>
                      {visibleModules.map((entry) => (
                        <option key={entry.course.id} value={entry.course.id}>
                          {entry.course.code} - {entry.course.name} ({entry.totalRemainingHours.toFixed(1)}h remaining)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field form-full">
                    <label>Module Name</label>
                    <input value={selectedCourse?.name || ''} disabled readOnly />
                  </div>

                  <div className="field">
                    <label>Class Type</label>
                    <input value={selectedModuleType} disabled readOnly />
                  </div>

                  <div className="field">
                    <label>Group</label>
                    <select multiple value={addForm.groupIds} onChange={(e) => {
                      const selected = Array.from(e.target.selectedOptions).map((option) => option.value);
                      const limited = selected.slice(0, 2);
                      if (selected.length > 2) {
                        toast("Shared Session Conflict: Maximum of 2 groups allowed in a shared class.", "error");
                      }
                      setAddForm((current) => ({ ...current, groupIds: limited, venueId: '' }));
                    }}>
                      <option value="" disabled>Select up to 2 groups</option>
                      {selectedCourseGroupOptions.map((group) => (
                        <option key={group.id} value={group.id} disabled={addForm.groupIds.length >= 2 && !addForm.groupIds.includes(group.id)}>{group.groupName} ({group.remainingHours.toFixed(1)}h remaining)</option>
                      ))}
                    </select>
                    <div style={{ marginTop: 6, fontSize: ".78rem", color: "var(--muted)" }}>Choose one group or a shared class with exactly two groups.</div>
                  </div>

                  <div className="field">
                    <label>Lecturer</label>
                    <select value={addForm.lecturerId} onChange={(e) => setAddForm((current) => ({ ...current, lecturerId: e.target.value, venueId: '' }))}>
                      <option value="">Select lecturer</option>
                      {lecturers.map((lecturer) => {
                        const isAvailable = availableLecturers.some((entry) => entry.id === lecturer.id);
                        return (
                          <option key={lecturer.id} value={lecturer.id} disabled={!isAvailable}>
                            {lecturer.name}{!isAvailable ? ' - Unavailable - Already Scheduled' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="field">
                    <label>Venue</label>
                    <select value={addForm.venueId} onChange={(e) => setAddForm((current) => ({ ...current, venueId: e.target.value }))}>
                      <option value="">Select venue</option>
                      {availableVenues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name} (cap: {venue.capacity})</option>)}
                    </select>
                  </div>

                  <div className="field">
                    <label>Day</label>
                    <select value={addForm.day} onChange={(e) => setAddForm((current) => ({ ...current, day: e.target.value, venueId: '' }))}>
                      {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                    </select>
                  </div>

                  <div className="field">
                    <label>Start Time</label>
                    <input type="time" value={addForm.startTime} onChange={(e) => setAddForm((current) => ({ ...current, startTime: e.target.value, venueId: '' }))} />
                  </div>

                  <div className="field">
                    <label>End Time</label>
                    <input type="time" value={addForm.endTime} onChange={(e) => setAddForm((current) => ({ ...current, endTime: e.target.value, venueId: '' }))} />
                  </div>

                  <div className="field form-full">
                    <label>Notes</label>
                    <textarea rows={3} value={addForm.notes} onChange={(e) => setAddForm((current) => ({ ...current, notes: e.target.value }))} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                  <button type="button" className="btn btn-outline" onClick={() => { setAddModalOpen(false); }}>Cancel</button>
                  <button type="button" className="btn btn-blue" onClick={submitAddClass} disabled={generating}>Add Class</button>
                </div>
              </div>
            </div>
          )}

          {viewMode === "edit" && editingAllocation && (
            <div className="panel" style={{ marginTop: "1rem" }} data-alloc-edit>
              <div className="panel-row">
                <h3>Edit Timetable Entry</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { clearEdit(); setViewMode("view"); }}>Cancel</button>
              </div>
              <div className="form-grid">
                <select name="alloc-session" value={editForm.sessionType} onChange={(e) => setEditForm((current) => ({ ...current, sessionType: e.target.value, venueId: "" }))}>
                  <option value="Theory">Theory</option>
                  <option value="Practical">Practical</option>
                </select>
                <select name="alloc-venue" value={editForm.venueId} onChange={(e) => setEditForm((current) => ({ ...current, venueId: e.target.value }))}>
                  <option value="">Select venue</option>
                  {(editForm.sessionType === "Practical" ? practicalVenues : theoryVenues).map((venue) => (
                    <option key={venue.id} value={venue.id}>{venue.name} (cap: {venue.capacity})</option>
                  ))}
                </select>
                <select name="alloc-lecturer" value={editForm.lecturerId} onChange={(e) => setEditForm((current) => ({ ...current, lecturerId: e.target.value }))}>
                  <option value="">Select lecturer</option>
                  {lecturers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
                <input name="alloc-date" type="date" value={editForm.date} onChange={(e) => setEditForm((current) => ({ ...current, date: e.target.value }))} />
                <input name="alloc-start" type="time" value={editForm.startTime} onChange={(e) => setEditForm((current) => ({ ...current, startTime: e.target.value }))} />
                <input name="alloc-end" type="time" value={editForm.endTime} onChange={(e) => setEditForm((current) => ({ ...current, endTime: e.target.value }))} />
                <div className="form-full" style={{ color: "var(--muted)", fontSize: ".84rem" }}>
                  Editing {editingAllocation.courseId} for {selectedFaculty}
                </div>
                <button type="button" className="btn btn-blue form-full" onClick={saveEdit}>Save Changes</button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    if (!editingAllocationId) return;
                    const allocation = db.allocations.find((entry) => entry.id === editingAllocationId);
                    const course = db.courses.find((entry) => entry.id === allocation?.courseId);
                    const facultyLabel = FACULTIES.find((faculty) => faculty.id === selectedFaculty)?.label || selectedFaculty;

                    setConfirmDialog({
                      title: "Delete class?",
                      message: `This will remove the selected timetable entry and unallocate it from the grid.`,
                      meta: `${course?.code || allocation?.courseId || "Class"} · ${facultyLabel}`,
                      confirmLabel: "Delete class",
                      onConfirm: async () => {
                        const updated = (db.allocations || []).filter((entry) => entry.id !== editingAllocationId);
                        setDb((current) => ({ ...current, allocations: updated }));
                        persistAutoAllocations({ ...db, allocations: updated });
                        clearEdit();
                        toast('Class deleted successfully.', 'success');
                        try { recomputeGenerationDiagnostics(); } catch (e) {}
                      },
                    });
                  }}
                  style={{ marginTop: 8 }}
                >
                  Delete Class
                </button>
              </div>
              {debugLog && (
                <div style={{ marginTop: 12, background: "#fff9f9", border: "1px solid #f5c6cb", padding: 10, borderRadius: 8 }}>
                  <strong style={{ color: "#7a1f2b" }}>Debug</strong>
                  <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, color: "#3b3b3b" }}>{JSON.stringify(debugLog, null, 2)}</pre>
                </div>
              )}
            </div>
          )}

          {confirmDialog && (
            <div
              className="confirm-overlay"
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              onClick={closeConfirmDialog}
            >
              <div className="confirm-modal" onClick={(event) => event.stopPropagation()}>
                <div className="confirm-modal-header">
                  <div className="confirm-modal-icon">
                    <SystemIcon name="trash" size={22} />
                  </div>
                  <div>
                    <h3 id="confirm-dialog-title" className="confirm-modal-title">{confirmDialog.title}</h3>
                    <p className="confirm-modal-copy">{confirmDialog.message}</p>
                  </div>
                </div>
                <div className="confirm-modal-meta">{confirmDialog.meta}</div>
                <div className="confirm-modal-actions">
                  <button type="button" className="btn btn-outline" onClick={closeConfirmDialog}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={async () => {
                      try {
                        await confirmDialog.onConfirm?.();
                        closeConfirmDialog();
                      } catch (error) {
                        console.error("Confirm action failed:", error);
                        toast(`Delete failed: ${error.message}`, "error");
                      }
                    }}
                  >
                    {confirmDialog.confirmLabel || "Delete"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </>
  );
}

// ─── Reports Tab ──────────────────────────────────────────────────────────────
function ReportsTab({ db }) {
  const [selectedReport, setSelectedReport] = useState("allocations");
  const allocations = getAutoAllocations(db);

  const reportData = useMemo(() => {
    if (selectedReport === "allocations") {
      return {
        title: "Allocations Report",
        description: "Preview of allocation records before download.",
        headers: ["ID", "Course Code", "Course Name", "Venue", "Lecturer", "Date", "Start", "End"],
        rows: allocations.map((a) => {
          const c = db.courses.find((x) => x.id === a.courseId);
          const v = db.venues.find((x) => x.id === a.venueId);
          const l = db.users.find((x) => x.id === a.lecturerId);
          return [a.id, c?.code, c?.name, v?.name, l?.name, a.date, a.startTime, a.endTime];
        }),
      };
    }

    return {
      title: "Users Report",
      description: "Preview of user records before download.",
      headers: ["ID", "Name", "Email", "Role"],
      rows: db.users.map((u) => [u.id, u.name, u.email, u.role]),
    };
  }, [allocations, db.courses, db.users, db.venues, selectedReport]);

  const download = (type) => {
    let headers, rows;
    if (type === "allocations") {
      headers = ["ID", "Course Code", "Course Name", "Venue", "Lecturer", "Date", "Start", "End"];
      rows = allocations.map((a) => {
        const c = db.courses.find((x) => x.id === a.courseId);
        const v = db.venues.find((x) => x.id === a.venueId);
        const l = db.users.find((x) => x.id === a.lecturerId);
        return [a.id, c?.code, c?.name, v?.name, l?.name, a.date, a.startTime, a.endTime];
      });
    } else {
      headers = ["ID", "Name", "Email", "Role"];
      rows = db.users.map((u) => [u.id, u.name, u.email, u.role]);
    }
    const csv = [headers, ...rows].map((r) => r.map((x) => `"${x ?? ""}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${type}_report.csv`;
    a.click();
  };
  return (
    <div className="panel"><h3>Download Reports</h3>
      <p style={{ color: "var(--muted)", fontSize: ".88rem", marginBottom: "1rem" }}>Preview a report on screen first, then download it if needed.</p>
      <div className="btn-row">
        <button className={`btn ${selectedReport === "allocations" ? "btn-blue" : "btn-outline"}`} onClick={() => setSelectedReport("allocations")}>View Allocations</button>
        <button className={`btn ${selectedReport === "users" ? "btn-blue" : "btn-outline"}`} onClick={() => setSelectedReport("users")}>View Users</button>
      </div>
      <div style={{ marginTop: "1rem", border: "1px solid var(--line)", borderRadius: 16, overflow: "hidden", background: "#fff" }}>
        <div style={{ padding: "1rem 1.1rem", borderBottom: "1px solid var(--line)" }}>
          <h4 style={{ margin: 0, fontSize: "1rem" }}>{reportData.title}</h4>
          <p style={{ margin: ".35rem 0 0", color: "var(--muted)", fontSize: ".85rem" }}>{reportData.description}</p>
        </div>
        <div className="table-wrap" style={{ margin: 0 }}>
          <table>
            <thead>
              <tr>{reportData.headers.map((header) => <th key={header}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {reportData.rows.length ? reportData.rows.map((row, index) => (
                <tr key={`${selectedReport}-${index}`}>
                  {row.map((cell, cellIndex) => <td key={cellIndex}>{cell ?? "—"}</td>)}
                </tr>
              )) : <tr><td colSpan={reportData.headers.length} style={{ color: "var(--muted)", fontStyle: "italic" }}>No records available.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="btn-row" style={{ marginTop: "1rem" }}>
        <button className="btn btn-blue" onClick={() => download(selectedReport)}>Download {reportData.title}</button>
      </div>
    </div>
  );
}

// ─── Archives Tab ─────────────────────────────────────────────────────────────
function ArchivesTab({ db }) {
  const past = getAutoAllocations(db).filter((a) => a.date < new Date().toISOString().slice(0, 10));
  return (
    <div className="panel"><h3>Archived Sessions ({past.length})</h3>
      <div className="table-wrap"><table>
        <thead><tr><th>Course</th><th>Venue</th><th>Date</th><th>Time</th></tr></thead>
        <tbody>{past.length ? past.map((a) => {
          const c = db.courses.find((x) => x.id === a.courseId);
          const v = db.venues.find((x) => x.id === a.venueId);
          return <tr key={a.id}><td><span className="badge badge-amber">{c?.code}</span></td><td>{v?.name}</td><td>{fmtDate(a.date)}</td><td>{a.startTime}–{a.endTime}</td></tr>;
        }) : <tr><td colSpan={4} style={{ color: "var(--muted)", fontStyle: "italic" }}>No past sessions.</td></tr>}</tbody>
      </table></div>
    </div>
  );
}

// ─── Modules Tab ──────────────────────────────────────────────────────────────
function ModulesTab({ db, user }) {
  const myCourses = db.courses.filter((c) => userHasCourse(user, c));
  return (
    <div className="panel"><h3>My Modules</h3>
      <div className="module-grid">
        {myCourses.map((c) => (
          <div key={c.id} className="module-card">
            <strong>{c.code}</strong><p>{c.name}</p>
            <p style={{ fontSize: ".78rem", color: "var(--muted)" }}>Group size: {c.groupSize}</p>
            <span className={`badge ${c.requiresLab ? "badge-teal" : "badge-blue"}`}>{c.requiresLab ? "Lab Required" : "No Lab Needed"}</span>
          </div>
        ))}
        {myCourses.length === 0 && <p style={{ color: "var(--muted)", fontStyle: "italic" }}>No modules assigned.</p>}
      </div>
    </div>
  );
}

// ─── NEW ROOM REQUEST SYSTEM ──────────────────────────────────────────────────
// Color scheme for enhanced UI
const RR_T = {
  bg:"#f0f2f7", navy:"#0a1628", navyLight:"#1a3a6e",
  accent:"#2563eb", accentLight:"#eff6ff", accentBorder:"#bfdbfe",
  green:"#16a34a", greenBg:"#f0fdf4", greenBorder:"#bbf7d0",
  red:"#dc2626", redBg:"#fef2f2", redBorder:"#fecaca",
  amber:"#d97706", amberBg:"#fffbeb", amberBorder:"#fde68a",
  purple:"#7c3aed", purpleBg:"#f5f3ff", purpleBorder:"#ddd6fe",
  teal:"#0d9488", tealBg:"#f0fdfa", tealBorder:"#99f6e4",
  text:"#0f172a", textMid:"#334155", textMuted:"#64748b", textFaint:"#94a3b8",
  white:"#ffffff", border:"#e2e8f0", borderDark:"#cbd5e1",
};

// Room Request Data Helpers
const rrBlankFilter = () => ({search:"",status:"",route:""});
const rrApplyFilter = (list, f) => {
  return list.filter(r=>{
    if(f.search){const q=f.search.toLowerCase();if(![r.id,r.module,r.roomType,r.requester,r.receiverLecturer].join(" ").toLowerCase().includes(q))return false;}
    if(f.status && r.status!==f.status) return false;
    if(f.route && r.routedTo!==f.route) return false;
    return true;
  });
};

const rrFmtDate = d => d ? new Date(d).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}) : "—";
const rrFmtNow  = () => new Date().toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const rrAddNotification = (list, payload) => {
  const base = [...(list || [])];
  base.push({
    id: nextId("n", base),
    fromUserId: payload.fromUserId || null,
    toRole: payload.toRole || "All",
    toUserId: payload.toUserId || null,
    title: payload.title || "Notification",
    message: payload.message || "",
    createdAt: new Date().toISOString(),
    readBy: [],
  });
  return base;
};

const rrRoomName = (room) => `${room.name}${room.capacity ? ` (cap. ${room.capacity})` : ""}${room.type ? ` · ${room.type}` : ""}`;
const rrRoomKey = (room) => room.id || room.name;
const rrNorm = (value) => String(value || "").trim().toLowerCase();
const rrSelectedRoomIds = (update) => Array.isArray(update?.rooms) ? update.rooms : update?.room ? [update.room] : [];
const rrRoomMatchesRequest = (room, req) => {
  const requestedType = rrNorm(req?.roomType);
  if (!requestedType) return true;
  const roomType = rrNorm(room?.type);
  if (requestedType.includes("lab")) return roomType.includes("lab");
  if (requestedType.includes("lecture")) return roomType.includes("lecture");
  return roomType === requestedType;
};
const rrAutoSchedulerMessage = (req, status, rooms = []) => {
  const roomNames = rooms.map(rrRoomName);
  const totalCapacity = rooms.reduce((sum, room) => sum + Number(room.capacity || 0), 0);
  const statusWord = status.toLowerCase();
  const roomSentence = roomNames.length ? ` Assigned rooms: ${roomNames.join(", ")}.` : "";
  const capacitySentence = roomNames.length ? ` Combined capacity: ${totalCapacity} students for a request of ${req.students}.` : "";
  const closing = status === "Approved"
    ? " The booking has been confirmed."
    : status === "Declined"
      ? " Please review the decision and submit a revised request if needed."
      : "";
  return `Room Request ${req.id.toUpperCase()} ${status}.

Your request has been ${statusWord} and assigned to ${roomNames.length ? roomNames.join(", ") : "the selected room"}.

${closing ? closing.trim() : ""}`.trim();
};

// Status Pill Component
function RRStatusPill({ s }) {
  const sm={Approved:{bg:RR_T.greenBg,border:RR_T.greenBorder,color:RR_T.green,dot:"#22c55e"},Declined:{bg:RR_T.redBg,border:RR_T.redBorder,color:RR_T.red,dot:"#ef4444"},Pending:{bg:RR_T.amberBg,border:RR_T.amberBorder,color:RR_T.amber,dot:"#f59e0b"},Forwarded:{bg:RR_T.purpleBg,border:RR_T.purpleBorder,color:RR_T.purple,dot:RR_T.purple}}[s]||{bg:RR_T.amberBg,border:RR_T.amberBorder,color:RR_T.amber,dot:"#f59e0b"};
  return <span style={{display:"inline-flex",alignItems:"center",gap:5,background:sm.bg,border:`1px solid ${sm.border}`,color:sm.color,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700,whiteSpace:"nowrap"}}><span style={{width:6,height:6,borderRadius:"50%",background:sm.dot}}/>{s}</span>;
}

// Route Pill Component
function RRRoutePill({ routedTo }) {
  const isLec = routedTo==="lecturer";
  return <span style={{display:"inline-flex",alignItems:"center",gap:5,background:isLec?RR_T.purpleBg:RR_T.tealBg,border:`1px solid ${isLec?RR_T.purpleBorder:RR_T.tealBorder}`,color:isLec?RR_T.purple:RR_T.teal,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700,whiteSpace:"nowrap"}}>{isLec?<><SystemIcon name="user" size={12} /> Lecturer</>:<><SystemIcon name="calendar" size={12} /> Scheduler</>}</span>;
}

// Chip Component
function RRChip({ label, color=RR_T.textMuted }) {
  return <span style={{background:color+"18",color,border:`1px solid ${color}30`,borderRadius:6,padding:"2px 8px",fontSize:11,fontWeight:600,whiteSpace:"nowrap"}}>{label}</span>;
}

// Filter Bar Component
function RRFilterBar({ filters, onChange, onClear, showRoute=true }) {
  const active = Object.values(filters).filter(Boolean).length;
  return (
    <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"14px 18px",marginBottom:16,boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:13,fontWeight:700,color:RR_T.textMid,display:"inline-flex",alignItems:"center",gap:6}}><SystemIcon name="search" size={13} /> Filters</span>
          {active>0&&<span style={{background:RR_T.accent,color:"#fff",borderRadius:10,padding:"1px 8px",fontSize:11,fontWeight:700}}>{active} active</span>}
        </div>
        {active>0&&<button onClick={onClear} style={{background:"none",border:`1px solid ${RR_T.border}`,color:RR_T.textMuted,borderRadius:6,padding:"3px 10px",fontSize:11,fontWeight:600,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:5}}><SystemIcon name="x" size={12} /> Clear all</button>}
      </div>
      <div style={{display:"grid",gridTemplateColumns:`repeat(${showRoute?3:2},1fr)`,gap:10}}>
        <input placeholder="Search ID, name, room…" value={filters.search} onChange={e=>onChange("search",e.target.value)} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}/>
        {showRoute&&<select value={filters.route} onChange={e=>onChange("route",e.target.value)} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit",appearance:"none",backgroundImage:`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,backgroundRepeat:"no-repeat",backgroundPosition:"right 11px center",paddingRight:32}}><option value="">All Routes</option><option value="lecturer">Lecturer</option><option value="scheduler">Scheduler</option></select>}
        <select value={filters.status} onChange={e=>onChange("status",e.target.value)} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit",appearance:"none",backgroundImage:`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,backgroundRepeat:"no-repeat",backgroundPosition:"right 11px center",paddingRight:32}}><option value="">All Statuses</option><option value="Pending">Pending</option><option value="Approved">Approved</option><option value="Declined">Declined</option></select>
      </div>
    </div>
  );
}

// Lecturer Room Request Tab
function RoomRequestTab({ db, setDb, user, toast }) {
  const [form, setForm] = useState({ roomType: "", module: "", students: "", date: "", start: "", end: "", reason: "", routedTo: "scheduler", manualReceiver: "" });
  const [filter, setFilter] = useState(rrBlankFilter());
  const [inboxFilter, setInboxFilter] = useState(rrBlankFilter());
  const [inboxUpdates, setInboxUpdates] = useState({});
  const [busy, setBusy] = useState(false);

  const myRequests = db.roomRequests?.filter((r) => r.requester === user.name) || [];
  const inbox = db.roomRequests?.filter((r) => r.receiverLecturer === user.name && r.routedTo === "lecturer" && !r.forwardedToScheduler) || [];
  const visibleMy = rrApplyFilter(myRequests, filter);
  const visibleInbox = rrApplyFilter(inbox, inboxFilter);
  const pendingMy = myRequests.filter(r=>r.status==="Pending").length;
  const inboxPending = inbox.filter(r=>r.status==="Pending").length;

  const handleSubmit = () => {
    if (!form.roomType || !form.module || !form.date || !form.start || !form.end || !form.students || !form.reason) {
      toast("Please complete all required fields.", "error");
      return;
    }
    if (form.routedTo === "lecturer" && !form.manualReceiver) {
      toast("Select a lecturer to route to.", "error");
      return;
    }
    setBusy(true);
    setTimeout(()=>{
      setDb(d => {
        const reqId = `rr${nextId("rr", d.roomRequests || [])}`;
        const newReq = {
          id: reqId,
          requester: user.name,
          module: form.module,
          roomType: form.roomType,
          date: form.date,
          time: `${form.start}–${form.end}`,
          students: parseInt(form.students),
          reason: form.reason,
          routedTo: form.routedTo,
          receiverLecturer: form.routedTo === "lecturer" ? form.manualReceiver : "",
          status: "Pending",
          assignedRoom: "",
          schedulerMsg: "",
          receiverMsg: "",
          suggestedTime: "",
          forwardedToScheduler: false,
          sentDate: rrFmtNow(),
        };

        let notifications = [...(d.notifications || [])];
        if (form.routedTo === "lecturer") {
          const receiver = (d.users || []).find(u => u.role === "Lecturer" && u.name === form.manualReceiver);
          if (receiver) {
            notifications = rrAddNotification(notifications, {
              fromUserId: user.id,
              toRole: "Lecturer",
              toUserId: receiver.id,
              title: "New room request from lecturer",
              message: `${user.name} sent you request ${reqId.toUpperCase()} for ${form.module} on ${rrFmtDate(form.date)} (${form.start}–${form.end}).`,
            });
          }
        } else {
          notifications = rrAddNotification(notifications, {
            fromUserId: user.id,
            toRole: "Scheduler",
            toUserId: null,
            title: "New room request for scheduler",
            message: `${user.name} submitted request ${reqId.toUpperCase()} for ${form.module}.`,
          });
        }

        return {
          ...d,
          roomRequests: [...(d.roomRequests || []), newReq],
          notifications,
        };
      });
      setForm({ roomType: "", module: "", students: "", date: "", start: "", end: "", reason: "", routedTo: "scheduler", manualReceiver: "" });
      setBusy(false);
      toast(`Request submitted to ${form.routedTo === "lecturer" ? form.manualReceiver : "Scheduler"}`, "success");
    }, 400);
  };

  const lecturers = db.users.filter(u => u.role === "Lecturer" && u.name !== user.name).map(u => u.name);
  const modules = db.courses.filter(c => userHasCourse(user, c)).map(c => `${c.code} – ${c.name}`);

  const handleInboxDecision = (reqId, status) => {
    const upd = inboxUpdates[reqId] || {};
    const msg = String(upd.msg || "").trim();
    if (!msg) {
      toast("Add a response message first.", "error");
      return;
    }
    setDb(d => {
      const req = (d.roomRequests || []).find(r => r.id === reqId);
      const requester = (d.users || []).find(u => u.role === "Lecturer" && u.name === req?.requester);
      let notifications = [...(d.notifications || [])];
      if (requester && req) {
        notifications = rrAddNotification(notifications, {
          fromUserId: user.id,
          toRole: "Lecturer",
          toUserId: requester.id,
          title: `Room request ${status.toLowerCase()}`,
          message: `${user.name} ${status.toLowerCase()} your request ${req.id.toUpperCase()}. ${msg}`,
        });
      }

      return {
        ...d,
        roomRequests: (d.roomRequests || []).map(r =>
          r.id === reqId
            ? { ...r, status, receiverMsg: msg, suggestedTime: upd.suggestedTime || "", forwardedToScheduler: false }
            : r
        ),
        notifications,
      };
    });
    setInboxUpdates(u => ({ ...u, [reqId]: {} }));
    toast(`Request ${status.toLowerCase()} and sent back to requester.`, "success");
  };

  const handleForwardToScheduler = (reqId) => {
    const upd = inboxUpdates[reqId] || {};
    const msg = String(upd.msg || "").trim() || "Forwarded to scheduler by receiving lecturer.";
    setDb(d => {
      const req = (d.roomRequests || []).find(r => r.id === reqId);
      const requester = (d.users || []).find(u => u.role === "Lecturer" && u.name === req?.requester);
      let notifications = [...(d.notifications || [])];
      notifications = rrAddNotification(notifications, {
        fromUserId: user.id,
        toRole: "Scheduler",
        toUserId: null,
        title: "Lecturer forwarded a room request",
        message: `${user.name} forwarded request ${reqId.toUpperCase()} to scheduler.`,
      });
      if (requester) {
        notifications = rrAddNotification(notifications, {
          fromUserId: user.id,
          toRole: "Lecturer",
          toUserId: requester.id,
          title: "Request forwarded to scheduler",
          message: `${user.name} forwarded your request ${reqId.toUpperCase()} to scheduler.`,
        });
      }

      return {
        ...d,
        roomRequests: (d.roomRequests || []).map(r =>
          r.id === reqId
            ? { ...r, forwardedToScheduler: true, status: "Pending", receiverMsg: msg }
            : r
        ),
        notifications,
      };
    });
    setInboxUpdates(u => ({ ...u, [reqId]: {} }));
    toast("Request forwarded to scheduler queue.", "success");
  };

  return (
    <>
      <div style={{padding:"24px 30px",width:"100%",maxWidth:"none",margin:0,minHeight:"100vh"}}>
        {/* Stats */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,marginBottom:22}}>
          <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
            <div style={{fontSize:22,fontWeight:800,color:RR_T.text}}>{myRequests.length}</div>
            <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Total Sent</div>
          </div>
          <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
            <div style={{fontSize:22,fontWeight:800,color:RR_T.amber}}>{pendingMy}</div>
            <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Pending</div>
          </div>
          <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
            <div style={{fontSize:22,fontWeight:800,color:RR_T.green}}>{myRequests.filter(r=>r.status==="Approved").length}</div>
            <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Approved</div>
          </div>
          <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
            <div style={{fontSize:22,fontWeight:800,color:RR_T.red}}>{myRequests.filter(r=>r.status==="Declined").length}</div>
            <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Declined</div>
          </div>
          <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
            <div style={{fontSize:22,fontWeight:800,color:RR_T.purple}}>{inboxPending}</div>
            <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Inbox</div>
          </div>
        </div>

        {/* Submit Form */}
        <div style={{background:RR_T.white,borderRadius:14,border:`1px solid ${RR_T.border}`,marginBottom:22,overflow:"hidden",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{padding:"18px 22px",borderBottom:`1px solid ${RR_T.border}`}}>
            <h2 style={{fontSize:15,fontWeight:700,color:RR_T.text}}>New Room Request</h2>
            <p style={{fontSize:12,color:RR_T.textMuted,marginTop:2}}>Route directly to a colleague or to the scheduler.</p>
          </div>
          <div style={{padding:"20px 22px"}}>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:14}}>
              <select value={form.module} onChange={e=>setForm(f=>({...f,module:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}><option value="">Module/Course</option>{modules.map(m=><option key={m}>{m}</option>)}</select>
              <select value={form.roomType} onChange={e=>setForm(f=>({...f,roomType:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}><option value="">Room Type</option>{LAB_TYPES.map(lt=><option key={lt.id}>{lt.label}</option>)}</select>
              <input type="number" placeholder="No. of Students" value={form.students} onChange={e=>setForm(f=>({...f,students:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}/>
              <select value={form.reason} onChange={e=>setForm(f=>({...f,reason:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}><option value="">Reason</option>{["Class Test","Makeup Class","Lab Practical","Extra Tutorial","Workshop","Exam Preparation"].map(r=><option key={r}>{r}</option>)}</select>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:14}}>
              <input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}/>
              <input type="time" value={form.start} onChange={e=>setForm(f=>({...f,start:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}/>
              <input type="time" value={form.end} onChange={e=>setForm(f=>({...f,end:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}/>
              <select value={form.routedTo} onChange={e=>setForm(f=>({...f,routedTo:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}><option value="scheduler">Route to Scheduler</option><option value="lecturer">Route to Lecturer</option></select>
            </div>
            {form.routedTo === "lecturer" && (
              <div style={{marginBottom:14}}>
                <select value={form.manualReceiver} onChange={e=>setForm(f=>({...f,manualReceiver:e.target.value}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit",width:"100%"}}><option value="">Select Lecturer</option>{lecturers.map(l=><option key={l}>{l}</option>)}</select>
              </div>
            )}
            <button onClick={handleSubmit} disabled={busy} style={{background:busy?RR_T.textMuted:RR_T.accent,color:"#fff",border:"none",borderRadius:8,padding:"9px 24px",fontSize:13,fontWeight:700,cursor:busy?"not-allowed":"pointer",opacity:busy?0.5:1,fontFamily:"inherit"}}>{busy?"Submitting…":"Submit Request"}</button>
          </div>
        </div>

        {/* My Requests Table */}
        <div style={{background:RR_T.white,borderRadius:14,border:`1px solid ${RR_T.border}`,overflow:"hidden",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{padding:"18px 22px",borderBottom:`1px solid ${RR_T.border}`}}>
            <h2 style={{fontSize:15,fontWeight:700,color:RR_T.text}}>My Sent Requests {myRequests.length>0&&<span style={{color:RR_T.textFaint,fontWeight:400,marginLeft:6}}>({myRequests.length})</span>}</h2>
          </div>
          <div style={{padding:"14px 22px 0"}}>
            <RRFilterBar filters={filter} onChange={(k,v)=>setFilter(p=>({...p,[k]:v}))} onClear={()=>setFilter(rrBlankFilter())} showRoute={true}/>
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
              <thead>
                <tr style={{background:RR_T.bg}}>
                  {["ID","Route","Module","Room","Date","Time","Students","Status","Response"].map(h=>(
                    <th key={h} style={{padding:"9px 14px",textAlign:"left",fontSize:10,fontWeight:700,color:RR_T.textMuted,letterSpacing:.5,whiteSpace:"nowrap",borderBottom:`1px solid ${RR_T.border}`,textTransform:"uppercase"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleMy.length===0?<tr><td colSpan={9} style={{padding:32,textAlign:"center",color:RR_T.textFaint,fontSize:13}}>{myRequests.length===0?"No requests yet.":"No matches."}</td></tr>:visibleMy.map((r,i)=>(
                  <tr key={r.id} style={{background:i%2===0?RR_T.white:RR_T.bg+"70",borderBottom:`1px solid ${RR_T.border}`,fontSize:13}}>
                    <td style={{padding:"11px 14px"}}><span style={{fontFamily:"monospace",fontWeight:600,fontSize:11,color:RR_T.accent,background:RR_T.accentLight,border:`1px solid ${RR_T.accentBorder}`,borderRadius:5,padding:"2px 7px"}}>{r.id.toUpperCase()}</span></td>
                    <td style={{padding:"11px 14px"}}><RRRoutePill routedTo={r.forwardedToScheduler?"scheduler":r.routedTo}/></td>
                    <td style={{padding:"11px 14px",color:RR_T.textMid,fontSize:12,maxWidth:150}}>{r.module}</td>
                    <td style={{padding:"11px 14px",fontWeight:600,color:RR_T.text}}>{r.roomType}</td>
                    <td style={{padding:"11px 14px",color:RR_T.textMid,whiteSpace:"nowrap"}}>{rrFmtDate(r.date)}</td>
                    <td style={{padding:"11px 14px",color:RR_T.textMid,whiteSpace:"nowrap"}}>{r.time}</td>
                    <td style={{padding:"11px 14px",color:RR_T.textMid}}>{r.students}</td>
                    <td style={{padding:"11px 14px"}}><RRStatusPill s={r.status}/></td>
                    <td style={{padding:"11px 14px",maxWidth:200,fontSize:12}}>{r.schedulerMsg||r.receiverMsg||<span style={{color:RR_T.textFaint}}>Awaiting response</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inbox from Other Lecturers */}
        <div style={{background:RR_T.white,borderRadius:14,border:`1px solid ${RR_T.border}`,marginTop:22,overflow:"hidden",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{padding:"18px 22px",borderBottom:`1px solid ${RR_T.border}`}}>
            <h2 style={{fontSize:15,fontWeight:700,color:RR_T.text}}>Received from Lecturers {inbox.length>0&&<span style={{color:RR_T.textFaint,fontWeight:400,marginLeft:6}}>({inbox.length})</span>}</h2>
            <p style={{fontSize:12,color:RR_T.textMuted,marginTop:2}}>Respond directly or forward to scheduler.</p>
          </div>
          <div style={{padding:"14px 22px 0"}}>
            <RRFilterBar filters={inboxFilter} onChange={(k,v)=>setInboxFilter(p=>({...p,[k]:v}))} onClear={()=>setInboxFilter(rrBlankFilter())} showRoute={false}/>
          </div>
          {visibleInbox.length===0?(
            <div style={{padding:32,textAlign:"center",color:RR_T.textFaint,fontSize:13}}>{inbox.length===0?"No lecturer-routed requests in your inbox.":"No matches."}</div>
          ):(
            <div style={{display:"flex",flexDirection:"column"}}>
              {visibleInbox.map((req)=>{
                const upd = inboxUpdates[req.id] || {};
                return (
                  <div key={req.id} style={{borderTop:`1px solid ${RR_T.border}`,padding:"18px 22px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10,flexWrap:"wrap",marginBottom:12}}>
                      <div>
                        <div style={{fontWeight:700,color:RR_T.text,fontSize:14}}>{req.requester}</div>
                        <div style={{fontSize:12,color:RR_T.textMuted}}>{req.module} • {req.roomType} • {rrFmtDate(req.date)} • {req.time}</div>
                      </div>
                      <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                        <RRChip label={req.reason}/>
                        <RRChip label={`${req.students} students`} color={RR_T.textMuted}/>
                        <RRStatusPill s={req.status}/>
                      </div>
                    </div>

                    <div style={{display:"grid",gridTemplateColumns:"1fr 180px",gap:10,marginBottom:10}}>
                      <input
                        placeholder="Reply message to requester"
                        value={upd.msg || ""}
                        onChange={e=>setInboxUpdates(u=>({...u,[req.id]:{...(u[req.id]||{}),msg:e.target.value}}))}
                        style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}
                      />
                      <input
                        type="time"
                        value={upd.suggestedTime || ""}
                        onChange={e=>setInboxUpdates(u=>({...u,[req.id]:{...(u[req.id]||{}),suggestedTime:e.target.value}}))}
                        style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}
                      />
                    </div>

                    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                      <button onClick={()=>handleInboxDecision(req.id, "Approved")} style={{background:RR_T.green,color:"#fff",border:"none",borderRadius:8,padding:"8px 14px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Approve</button>
                      <button onClick={()=>handleInboxDecision(req.id, "Declined")} style={{background:RR_T.red,color:"#fff",border:"none",borderRadius:8,padding:"8px 14px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Decline</button>
                      <button onClick={()=>handleForwardToScheduler(req.id)} style={{background:RR_T.accent,color:"#fff",border:"none",borderRadius:8,padding:"8px 14px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Forward to Scheduler</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// Scheduler Room Request Management Tab
function RoomRequestsManagementTab({ db, setDb, user, toast }) {
  const [pendF, setPendF] = useState(rrBlankFilter());
  const [resF, setResF] = useState(rrBlankFilter());
  const [updates, setUpdates] = useState({});

  const allRequests = db.roomRequests || [];
  const availableRooms = useMemo(() => [...(db.venues || [])].sort((a, b) => (a.capacity || 0) - (b.capacity || 0)), [db.venues]);
  const forScheduler = allRequests.filter(r => r.routedTo === "scheduler" || r.forwardedToScheduler);
  const pending = rrApplyFilter(forScheduler.filter(r => r.status === "Pending"), pendF);
  const resolved = rrApplyFilter(forScheduler.filter(r => r.status !== "Pending"), resF);
  const allPending = forScheduler.filter(r => r.status === "Pending");

  const handleSend = (reqId) => {
    const upd = updates[reqId];
    if (!upd || !upd.status) { toast("Select Approve or Decline.", "error"); return; }
    const req = allRequests.find((request) => request.id === reqId);
    const requester = (db.users || []).find((u) => u.role === "Lecturer" && u.name === req?.requester);
    const selectedRoomIds = rrSelectedRoomIds(upd);
    const selectedRooms = selectedRoomIds
      .map((roomId) => availableRooms.find((room) => room.id === roomId || room.name === roomId))
      .filter(Boolean);
    const selectedCapacity = selectedRooms.reduce((sum, room) => sum + Number(room.capacity || 0), 0);
    const finalMessage = String(upd.msg || "").trim() || rrAutoSchedulerMessage(req || { id: reqId, students: 0 }, upd.status, selectedRooms);

    if (upd.status === "Approved" && selectedRooms.length === 0) {
      toast("Select at least one room before approving.", "error");
      return;
    }
    if (upd.status === "Approved" && Number(req?.students || 0) > selectedCapacity) {
      toast(`Selected rooms only hold ${selectedCapacity} students. Request needs ${req?.students || 0}.`, "error");
      return;
    }
    
    setDb(d => {
      let notifications = [...(d.notifications || [])];
      if (requester && req) {
        notifications = rrAddNotification(notifications, {
          fromUserId: user.id,
          toRole: "Lecturer",
          toUserId: requester.id,
          title: `Scheduler ${upd.status.toLowerCase()} request`,
          message: finalMessage,
        });
      }

      return {
        ...d,
        roomRequests: d.roomRequests.map(r => 
          r.id === reqId ? { ...r, status: upd.status, schedulerMsg: finalMessage, assignedRoom: selectedRooms.map(rrRoomName).join(", "), assignedRooms: selectedRoomIds } : r
        ),
        notifications,
      };
    });
    setUpdates(u => ({...u, [reqId]: {}}));
    toast(`Request marked as ${upd.status}.`, "success");
  };

  return (
    <div style={{padding:"24px 30px",width:"100%",maxWidth:"none",margin:0,minHeight:"100vh"}}>
      {/* Stats */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,marginBottom:22}}>
        <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{fontSize:22,fontWeight:800,color:RR_T.text}}>{allRequests.length}</div>
          <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>All Requests</div>
        </div>
        <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{fontSize:22,fontWeight:800,color:RR_T.amber}}>{allPending.length}</div>
          <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>My Queue (Pending)</div>
        </div>
        <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{fontSize:22,fontWeight:800,color:RR_T.green}}>{forScheduler.filter(r=>r.status==="Approved").length}</div>
          <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Approved</div>
        </div>
        <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{fontSize:22,fontWeight:800,color:RR_T.red}}>{forScheduler.filter(r=>r.status==="Declined").length}</div>
          <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Declined</div>
        </div>
        <div style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:12,padding:"15px 18px",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
          <div style={{fontSize:22,fontWeight:800,color:RR_T.purple}}>{allRequests.filter(r=>r.routedTo==="lecturer"&&!r.forwardedToScheduler).length}</div>
          <div style={{fontSize:11,color:RR_T.textMuted,fontWeight:500,marginTop:3}}>Lecturer↔Lecturer</div>
        </div>
      </div>

      {/* Pending Queue */}
      <div style={{background:RR_T.white,borderRadius:14,border:`1px solid ${RR_T.border}`,marginBottom:22,overflow:"hidden",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
        <div style={{padding:"18px 22px",borderBottom:`1px solid ${RR_T.border}`}}>
          <h2 style={{fontSize:15,fontWeight:700,color:RR_T.text}}>My Pending Queue {allPending.length>0&&<span style={{color:RR_T.textFaint,fontWeight:400,marginLeft:6}}>({allPending.length})</span>}</h2>
          <p style={{fontSize:12,color:RR_T.textMuted,marginTop:2}}>Requests routed to you or forwarded from lecturers.</p>
        </div>
        <div style={{padding:"14px 22px 0"}}>
          <RRFilterBar filters={pendF} onChange={(k,v)=>setPendF(p=>({...p,[k]:v}))} onClear={()=>setPendF(rrBlankFilter())} showRoute={true}/>
        </div>
        {pending.length===0?(
          <div style={{padding:36,textAlign:"center",color:RR_T.textFaint,fontSize:13}}>{allPending.length===0?<span style={{display:"inline-flex",alignItems:"center",gap:6}}><SystemIcon name="check" size={14} /> Queue empty — all caught up!</span>:"No matches."}</div>
        ):(
          <div style={{display:"flex",flexDirection:"column"}}>
            {pending.map((req,i)=>{
              const upd = updates[req.id] || {};
              const roomSearch = String(upd.roomSearch || "").trim().toLowerCase();
              const selectedRoomIds = rrSelectedRoomIds(upd);
              const selectedRooms = selectedRoomIds
                .map((roomId) => availableRooms.find((room) => room.id === roomId || room.name === roomId))
                .filter(Boolean);
              const selectedCapacity = selectedRooms.reduce((sum, room) => sum + Number(room.capacity || 0), 0);
              const candidateRooms = [...availableRooms]
                .filter((room) => rrRoomMatchesRequest(room, req))
                .map((room) => ({ room, preferred: !req.roomType || rrNorm(room.type) === rrNorm(req.roomType) }))
                .sort((a, b) => Number(b.preferred) - Number(a.preferred) || (a.room.capacity || 0) - (b.room.capacity || 0));
              const filteredRooms = candidateRooms.filter(({ room }) => {
                if (!roomSearch) return true;
                return [room.name, room.type, String(room.capacity || "")].join(" ").toLowerCase().includes(roomSearch);
              });
              return (
                <div key={req.id} style={{borderTop:`1px solid ${RR_T.border}`,padding:"20px 22px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,gap:10,flexWrap:"wrap"}}>
                    <div style={{display:"flex",alignItems:"center",gap:12}}>
                      <div style={{width:42,height:42,borderRadius:11,background:`linear-gradient(135deg,#1a3a6e,#2563eb)`,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:800,fontSize:16}}>{req.requester.split(" ").pop()[0]}</div>
                      <div>
                        <div style={{fontWeight:700,color:RR_T.text,fontSize:14}}>{req.requester}</div>
                        <div style={{color:RR_T.textMuted,fontSize:12}}>{req.module}</div>
                        {req.forwardedToScheduler&&<div style={{marginTop:3}}><RRChip label={<><SystemIcon name="refreshCcw" size={11} /> Forwarded by lecturer</>} color={RR_T.purple}/></div>}
                      </div>
                    </div>
                    <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
                      <RRChip label={req.reason}/>
                      <RRChip label={`${req.students} students`} color={RR_T.textMuted}/>
                      <RRChip label={rrFmtDate(req.date)} color={RR_T.accent}/>
                      <RRChip label={req.time}/>
                      <RRStatusPill s={req.status}/>
                    </div>
                  </div>

                  <div style={{display:"grid",gridTemplateColumns:"1.2fr 1fr 1.8fr",gap:14,alignItems:"start"}}>
                    <div style={{border:`1px solid ${RR_T.border}`,borderRadius:10,padding:12,background:RR_T.bg}}>
                      <div style={{fontSize:11,fontWeight:700,color:RR_T.textMuted,letterSpacing:.4,textTransform:"uppercase",marginBottom:8}}>Select Room(s)</div>
                      <details style={{position:"relative"}}>
                        <summary style={{listStyle:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,background:RR_T.white,border:`1px solid ${RR_T.border}`,borderRadius:8,padding:"10px 12px",fontSize:13,fontFamily:"inherit"}}>
                          <span style={{color:RR_T.text,fontWeight:600}}>{selectedRoomIds.length ? `${selectedRoomIds.length} room${selectedRoomIds.length===1?"":"s"} selected` : "Search and select rooms"}</span>
                          <span style={{color:RR_T.text, fontWeight:700}}>⌄</span>
                        </summary>
                        <div style={{marginTop:8,border:`1px solid ${RR_T.border}`,borderRadius:10,background:RR_T.white,boxShadow:"0 8px 24px rgba(0,0,0,.08)",overflow:"hidden"}}>
                          <div style={{padding:10,borderBottom:`1px solid ${RR_T.border}`}}>
                            <input
                              placeholder="Search rooms by name"
                              value={upd.roomSearch || ""}
                              onChange={e=>setUpdates(u=>({...u,[req.id]:{...u[req.id],roomSearch:e.target.value}}))}
                              style={{width:"100%",background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit"}}
                            />
                          </div>
                          <div style={{maxHeight:220,overflowY:"auto"}}>
                            {filteredRooms.length===0 ? (
                              <div style={{padding:14,color:RR_T.text,fontSize:12,fontWeight:600}}>No matching rooms.</div>
                            ) : filteredRooms.map(({ room }) => {
                              const checked = selectedRoomIds.includes(room.id);
                              return (
                                <label key={rrRoomKey(room)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"10px 12px",borderBottom:`1px solid ${RR_T.border}`,cursor:"pointer",background:checked?RR_T.accentLight:RR_T.white}}>
                                  <span style={{display:"flex",alignItems:"center",gap:10,minWidth:0}}>
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => setUpdates((u) => {
                                        const current = new Set(rrSelectedRoomIds(u[req.id]));
                                        if (current.has(room.id)) current.delete(room.id); else current.add(room.id);
                                        return { ...u, [req.id]: { ...u[req.id], rooms: Array.from(current) } };
                                      })}
                                    />
                                    <span style={{display:"flex",flexDirection:"column",minWidth:0}}>
                                      <span style={{fontSize:13,fontWeight:700,color:RR_T.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{room.name}</span>
                                      <span style={{fontSize:11,color:RR_T.textMuted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{room.type} | Capacity: {room.capacity}</span>
                                    </span>
                                  </span>
                                  <span style={{fontSize:11,fontWeight:700,color:checked?RR_T.accent:RR_T.textFaint,whiteSpace:"nowrap"}}>{checked ? "Selected" : ""}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </details>
                      <div style={{marginTop:10,display:"flex",flexWrap:"wrap",gap:8}}>
                        {selectedRooms.length===0 ? <span style={{fontSize:12,color:RR_T.text,fontWeight:600}}>No rooms selected.</span> : selectedRooms.map((room) => (
                          <span key={room.id} style={{display:"inline-flex",alignItems:"center",gap:6,background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:999,padding:"5px 10px",fontSize:11,fontWeight:700}}>
                            {room.name} · {room.capacity}
                            <button
                              type="button"
                              onClick={() => setUpdates((u) => {
                                const current = new Set(rrSelectedRoomIds(u[req.id]));
                                current.delete(room.id);
                                return { ...u, [req.id]: { ...u[req.id], rooms: Array.from(current) } };
                              })}
                              style={{border:"none",background:"transparent",color:"inherit",cursor:"pointer",padding:0,lineHeight:1}}
                            >×</button>
                          </span>
                        ))}
                      </div>
                      <div style={{marginTop:10,fontSize:12,color:RR_T.text,fontWeight:600}}>
                        Total combined capacity: <strong style={{color:selectedCapacity >= Number(req.students || 0) ? RR_T.green : RR_T.red}}>{selectedCapacity}</strong> / {req.students}
                      </div>
                    </div>
                    <div>
                      <div style={{fontSize:11,fontWeight:700,color:RR_T.textMuted,letterSpacing:.4,textTransform:"uppercase",marginBottom:6}}>Decision</div>
                      <div style={{display:"flex",gap:8}}>
                        {["Approved","Declined"].map(s=>(
                          <button key={s} onClick={()=>setUpdates(u=>({...u,[req.id]:{...u[req.id],status:s}}))}
                            style={{flex:1,padding:"9px 0",borderRadius:8,border:`2px solid ${upd.status===s?(s==="Approved"?RR_T.green:RR_T.red):RR_T.border}`,background:upd.status===s?(s==="Approved"?RR_T.greenBg:RR_T.redBg):RR_T.white,color:upd.status===s?(s==="Approved"?RR_T.green:RR_T.red):RR_T.textMuted,fontWeight:700,fontSize:12,cursor:"pointer",transition:"all .15s",fontFamily:"inherit"}}>
                            <span style={{display:"inline-flex",alignItems:"center",gap:5}}>{s==="Approved"?<><SystemIcon name="check" size={12} /> Approve</>:<><SystemIcon name="x" size={12} /> Decline</>}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea placeholder="Optional response to requester…" value={upd.msg||""} onChange={e=>setUpdates(u=>({...u,[req.id]:{...u[req.id],msg:e.target.value}}))} style={{background:RR_T.white,border:`1px solid ${RR_T.border}`,color:RR_T.text,borderRadius:8,padding:"8px 12px",fontSize:13,outline:"none",fontFamily:"inherit",minHeight:"60px",resize:"vertical"}}/>
                  </div>

                  <div style={{display:"flex",justifyContent:"flex-end",gap:8,marginTop:14}}>
                    <button onClick={()=>handleSend(req.id)} style={{background:RR_T.accent,color:"#fff",border:"none",borderRadius:8,padding:"9px 18px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Send Response</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Resolved Queue */}
      <div style={{background:RR_T.white,borderRadius:14,border:`1px solid ${RR_T.border}`,overflow:"hidden",boxShadow:"0 1px 3px rgba(0,0,0,.08)"}}>
        <div style={{padding:"18px 22px",borderBottom:`1px solid ${RR_T.border}`}}>
          <h2 style={{fontSize:15,fontWeight:700,color:RR_T.text}}>Resolved Requests {resolved.length>0&&<span style={{color:RR_T.textFaint,fontWeight:400,marginLeft:6}}>({resolved.length})</span>}</h2>
        </div>
        <div style={{padding:"14px 22px 0"}}>
          <RRFilterBar filters={resF} onChange={(k,v)=>setResF(p=>({...p,[k]:v}))} onClear={()=>setResF(rrBlankFilter())} showRoute={true}/>
        </div>
        <div style={{overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
            <thead>
              <tr style={{background:RR_T.bg}}>
                {["ID","Requester","Module","Requested","Assigned","Date","Time","Status","Response"].map(h=>(
                  <th key={h} style={{padding:"9px 14px",textAlign:"left",fontSize:10,fontWeight:700,color:RR_T.textMuted,letterSpacing:.5,whiteSpace:"nowrap",borderBottom:`1px solid ${RR_T.border}`,textTransform:"uppercase"}}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resolved.length===0?<tr><td colSpan={9} style={{padding:32,textAlign:"center",color:RR_T.textFaint,fontSize:13}}>No resolved requests yet.</td></tr>:resolved.map((r,i)=>(
                <tr key={r.id} style={{background:i%2===0?RR_T.white:RR_T.bg+"70",borderBottom:`1px solid ${RR_T.border}`}}>
                  <td style={{padding:"11px 14px"}}><span style={{fontFamily:"monospace",fontWeight:600,fontSize:11,color:RR_T.accent,background:RR_T.accentLight,border:`1px solid ${RR_T.accentBorder}`,borderRadius:5,padding:"2px 7px"}}>{r.id.toUpperCase()}</span></td>
                  <td style={{padding:"11px 14px",fontWeight:600,color:RR_T.text,whiteSpace:"nowrap"}}>{r.requester}</td>
                  <td style={{padding:"11px 14px",color:RR_T.textMid,fontSize:12,maxWidth:150}}>{r.module}</td>
                  <td style={{padding:"11px 14px",color:RR_T.textMid}}>{r.roomType}</td>
                  <td style={{padding:"11px 14px",color:(r.assignedRooms?.length||r.assignedRoom)?RR_T.text:RR_T.textFaint,fontWeight:(r.assignedRooms?.length||r.assignedRoom)?600:400}}>{(r.assignedRooms?.length ? r.assignedRooms.map((roomId) => availableRooms.find((room) => room.id === roomId || room.name === roomId)).filter(Boolean).map(rrRoomName).join(", ") : r.assignedRoom) || "—"}</td>
                  <td style={{padding:"11px 14px",color:RR_T.textMid,whiteSpace:"nowrap"}}>{rrFmtDate(r.date)}</td>
                  <td style={{padding:"11px 14px",color:RR_T.textMid,whiteSpace:"nowrap"}}>{r.time}</td>
                  <td style={{padding:"11px 14px"}}><RRStatusPill s={r.status}/></td>
                  <td style={{padding:"11px 14px",maxWidth:180,fontSize:12}}>{(r.schedulerMsg||r.receiverMsg||"—").slice(0,60)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Timetable Tab ────────────────────────────────────────────────────────────
const SESSION_COLORS = [
  { bg: "#eff6ff", border: "#3b82f6", text: "#1d4ed8", light: "#dbeafe" },
  { bg: "#f0fdfa", border: "#0d9488", text: "#0f766e", light: "#ccfbf1" },
  { bg: "#fdf4ff", border: "#a855f7", text: "#7e22ce", light: "#f3e8ff" },
  { bg: "#fff7ed", border: "#f97316", text: "#c2410c", light: "#fed7aa" },
  { bg: "#fff1f2", border: "#f43f5e", text: "#be123c", light: "#ffe4e6" },
  { bg: "#f0fdf4", border: "#22c55e", text: "#15803d", light: "#dcfce7" },
];

const SLOTS = [
  { label: "08:00", end: "09:00" },
  { label: "09:00", end: "10:00" },
  { label: "10:00", end: "11:00" },
  { label: "11:00", end: "12:00" },
  { label: "12:00", end: "13:00" },
  { label: "13:00", end: "14:00" },
  { label: "14:00", end: "15:00" },
  { label: "15:00", end: "16:00" },
  { label: "16:00", end: "17:00" },
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const getWeekDatesForAnchor = (anchorDate) => {
  const today = new Date(anchorDate);
  const currentDay = today.getDay();
  const offset = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(today);
  monday.setDate(today.getDate() + offset);

  return DAYS.map((_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return date.toISOString().slice(0, 10);
  });
};
const getAllocationSpan = (allocation) => {
  if (!allocation) return 1;
  const durationFromTimes = Math.max(1, Math.round((toMin(allocation.endTime) - toMin(allocation.startTime)) / 60));
  const durationFromData = Math.max(1, parseInt(allocation.durationHours, 10) || 1);
  return Math.min(SLOTS.length, Math.max(durationFromTimes, durationFromData));
};

function TimetableTab({ db, user }) {
  const allAllocations = getAutoAllocations(db)
  const allocations = allAllocations.filter((a) => {
    const course = db.courses.find((c) => c.id === a.courseId)
    if (!course) return false
    // If user has a verified profile, restrict by faculty and year
    const profileFaculty = user?.profile?.facultyId
    const profileYear = user?.profile?.yearOfStudy
    if (profileFaculty && course.facultyId && String(course.facultyId).toLowerCase() !== String(profileFaculty).toLowerCase()) return false
    if (profileYear && String(course.yearOfStudy) !== String(profileYear)) return false
    // Also ensure the student is enrolled in the course (match by id or code)
    return userHasCourse(user, course)
  })
  const visibleAllocations = allocations.length > 0 ? allocations : allAllocations
  const SA_TIME_ZONE = "Africa/Johannesburg";

  const currentWeekDates = useMemo(() => getWeekDatesForAnchor(new Date()), []);
  const activeAnchorDate = useMemo(() => {
    const hasCurrentWeekSessions = visibleAllocations.some((allocation) => currentWeekDates.includes(allocation.date));
    if (hasCurrentWeekSessions) {
      return new Date();
    }

    const nextSessionDate = [...visibleAllocations]
      .map((allocation) => allocation.date)
      .filter(Boolean)
      .sort()[0];

    return nextSessionDate ? new Date(`${nextSessionDate}T00:00:00`) : new Date();
  }, [currentWeekDates, visibleAllocations]);

  const weekDates = useMemo(() => {
    return getWeekDatesForAnchor(activeAnchorDate);
  }, [activeAnchorDate]);

  // Build days-as-rows grid so student view matches uploaded structure
  const grid = DAYS.map(() => SLOTS.map(() => null));
  visibleAllocations.forEach((allocation) => {
    if (!allocation?.date || !allocation?.startTime || !allocation?.endTime) return;
    const dayIndex = weekDates.indexOf(allocation.date);
    const slotIndex = SLOTS.findIndex((slot) => overlaps(slot.label, slot.end, allocation.startTime, allocation.endTime));
    if (dayIndex >= 0 && slotIndex >= 0) {
      grid[dayIndex][slotIndex] = allocation;
    }
  });

  const saWeekday = new Intl.DateTimeFormat("en-ZA", {
    timeZone: SA_TIME_ZONE,
    weekday: "short",
  }).format(new Date());
  const todayIdx = DAY_SHORT.indexOf(saWeekday);

  const headerDateLabel = (dayIndex) => {
    if (todayIdx < 0) return "";
    const dayOffset = dayIndex - todayIdx;
    const date = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000);
    return new Intl.DateTimeFormat("en-ZA", {
      timeZone: SA_TIME_ZONE,
      day: "numeric",
      month: "short",
    }).format(date);
  };

  const totalSessions = grid.flat().filter(Boolean).length;
  const uniqueCodes = [...new Set(grid.flat().filter(Boolean).map((s) => db.courses.find((course) => course.id === s.courseId)?.code).filter(Boolean))];

  return (
    <div>
      {/* Legend / summary */}
      <div style={{ display: "flex", gap: ".7rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        {uniqueCodes.length ? uniqueCodes.map((code, i) => {
              const col = SESSION_COLORS[i % SESSION_COLORS.length];
          return (
            <div key={code} style={{ display: "flex", alignItems: "center", gap: ".4rem", background: col.light, border: `1px solid ${col.border}`, borderRadius: "999px", padding: ".25rem .85rem", fontSize: ".78rem", fontWeight: 600, color: col.text }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: col.border, display: "inline-block" }} />
              {code}
            </div>
          );
        }) : <div style={{ fontSize: ".8rem", color: "var(--muted)" }}>No course matches found, showing the available timetable preview.</div>}
        <div style={{ marginLeft: "auto", fontSize: ".8rem", color: "var(--muted)", alignSelf: "center" }}>{totalSessions} sessions this week</div>
      </div>

      {/* Grid */}
      <div style={{ background: "var(--white)", border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden", boxShadow: "var(--shadow)" }}>
        {/* Header row */}
        <div style={{ display: "grid", gridTemplateColumns: "160px repeat(9, 1fr)", borderBottom: "2px solid var(--line)" }}>
          <div style={{ padding: ".7rem .5rem", background: "#f8fafc", fontWeight: 700 }}>Day / Time</div>
          {SLOTS.map((slot, si) => {
            return (
              <div key={si} style={{ padding: ".6rem .5rem", textAlign: "center", background: "#f8fafc", borderLeft: "1px solid var(--line)", fontSize: ".88rem", fontWeight: 700 }}>
                {slot.label.replace(":", "h")}<br/><span style={{ fontSize: ".78rem", fontWeight: 500 }}>{slot.end.replace(":", "h")}</span>
              </div>
            );
          })}
        </div>

        {/* Day rows */}
        {DAYS.map((day, di) => {
          const isToday = di === todayIdx;
          const rowCells = [];
          for (let si = 0; si < SLOTS.length; si += 1) {
            const session = grid[di][si];
            if (!session) {
              rowCells.push(<div key={si} style={{ borderLeft: "1px solid var(--line)", padding: ".45rem .45rem", background: isToday ? "rgba(11,42,92,.02)" : "transparent", display: "flex", alignItems: "stretch" }} />);
              continue;
            }

            const span = getAllocationSpan(session);
            const course = db.courses.find((entry) => entry.id === session.courseId);
            const colorIndex = Math.abs((course?.code || session.courseId || "").split("").reduce((sum, character) => sum + character.charCodeAt(0), 0)) % SESSION_COLORS.length;
            const color = SESSION_COLORS[colorIndex];
            const venue = db.venues.find((entry) => entry.id === session.venueId);
            const lecturer = db.users.find((entry) => entry.id === session.lecturerId);
            rowCells.push(
              <div key={si} style={{ gridColumn: `span ${span}`, borderLeft: "1px solid var(--line)", padding: ".45rem .45rem", background: isToday ? "rgba(11,42,92,.02)" : "transparent", display: "flex", alignItems: "stretch" }}>
                <div style={{
                  flex: 1, background: color.bg,
                  border: `1.5px solid ${color.border}`,
                  borderLeft: `4px solid ${color.border}`,
                  borderRadius: 9, padding: ".45rem .55rem",
                  display: "flex", flexDirection: "column", gap: ".18rem",
                  cursor: "default",
                }}>
                  <div style={{ fontSize: ".78rem", fontWeight: 800, color: color.text }}>{course?.code}</div>
                  <div style={{ fontSize: ".76rem", fontWeight: 500, color: "var(--ink)", lineHeight: 1.2 }}>{course?.name}</div>
                  {session.groupName && <div style={{ fontSize: ".7rem", color: "var(--muted)" }}>{session.groupName}{session.durationHours ? ` · ${session.durationHours}h` : ""}</div>}
                  {session.sessionType && <div style={{ fontSize: ".7rem", color: "var(--muted)" }}>{session.sessionType}</div>}
                  {venue && <div style={{ fontSize: ".7rem", color: "var(--muted)", marginTop: ".1rem", display: "flex", alignItems: "center", gap: ".25rem" }}><SystemIcon name="location" size={11} /> {venue.name}</div>}
                  {lecturer && <div style={{ fontSize: ".7rem", color: "var(--muted)", display: "flex", alignItems: "center", gap: ".25rem" }}><SystemIcon name="user" size={11} /> {lecturer.name}</div>}
                  <div style={{ fontSize: ".7rem", color: "var(--muted)" }}>{session.startTime} - {session.endTime}</div>
                  {session.published && <span className="badge badge-green" style={{ marginTop: ".45rem" }}>Published</span>}
                </div>
              </div>
            );
            si += span - 1;
          }

          return (
            <div key={day} style={{ display: "grid", gridTemplateColumns: "160px repeat(9, 1fr)", borderBottom: di < DAYS.length - 1 ? "1px solid var(--line)" : "none", minHeight: 72 }}>
              <div style={{ padding: ".75rem .6rem", background: "#f8fafc", borderRight: "1px solid var(--line)", display: "flex", alignItems: "center", gap: ".4rem", fontWeight: 700 }}>{day} <div style={{ fontSize: ".78rem", color: "var(--muted)", marginLeft: 8 }}>{headerDateLabel(di)}</div></div>
              {rowCells}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <p style={{ fontSize: ".78rem", color: "var(--muted)", marginTop: ".9rem", textAlign: "center" }}>
        {typeof window !== "undefined" && window.innerWidth < 768 ? "Swipe horizontally to view the full timetable · Times shown are SAST" : "Hover over a session card to highlight it · Times shown are SAST"}
      </p>
    </div>
  );
}

// ─── Notifications Tab ────────────────────────────────────────────────────────
function NotificationsTab({ db, setDb, user, toast }) {
  const isHiddenDashboardNotification = (notification) =>
    /timetable published/i.test(String(notification?.title || ''));

  const visible = db.notifications.filter((n) =>
    (n.toRole === "All" || n.toRole === user.role || n.toUserId === user.id) && !isHiddenDashboardNotification(n)
  );
  const unread = visible.filter((n) => !n.readBy.includes(user.id));

  const markAllRead = () => {
    setDb((d) => ({ ...d, notifications: d.notifications.map((n) => visible.some((v) => v.id === n.id) ? { ...n, readBy: [...new Set([...n.readBy, user.id])] } : n) }));
    toast("All notifications marked as read.", "success");
  };
  return (
    <div className="panel">
      <div className="panel-row">
        <h3>Inbox {unread.length > 0 && <span className="badge badge-rose" style={{ marginLeft: ".4rem" }}>{unread.length} new</span>}</h3>
        {unread.length > 0 && <button className="btn btn-outline btn-sm" onClick={markAllRead}>Mark all read</button>}
      </div>
      {visible.length === 0 ? <p style={{ color: "var(--muted)", fontStyle: "italic" }}>No notifications.</p>
        : visible.map((n) => {
          const sender = db.users.find((u) => u.id === n.fromUserId);
          const isUnread = !n.readBy.includes(user.id);
          return (
            <div key={n.id} className={`notif-row ${isUnread ? "notif-unread" : ""}`}>
              <div className="notif-icon">{isUnread ? <SystemIcon name="bell" size={16} /> : <SystemIcon name="inbox" size={16} />}</div>
              <div className="notif-body">
                <div className="title">{n.title}</div>
                <div className="msg">{n.message}</div>
                <div className="meta">From: {sender?.name || "System"} · {fmt(n.createdAt)}</div>
              </div>
            </div>
          );
        })}
    </div>
  );
}

// ─── Notify Tab ───────────────────────────────────────────────────────────────
function NotifyTab({ db, setDb, user, toast, reloadDb }) {
  const [form, setForm] = useState({ to: "", title: "", message: "" });
  const [sending, setSending] = useState(false);
  const isAdminOrScheduler = ["Admin", "Scheduler"].includes(user.role);
  const assignedModules = db.courses.filter((course) => userHasCourse(user, course));
  const otherLecturers = db.users.filter((entry) => entry.role === "Lecturer" && entry.id !== user.id);

  const send = async () => {
    if (!form.to || !form.title || !form.message.trim()) { toast("Fill all fields.", "error"); return; }
    const [type, val] = form.to.split(":");

    if (user.role === "Lecturer") {
      if (type === "role" && val === "Lecturer") {
        try {
          setSending(true);
          const response = await fetch(`${API_BASE}/api/lecturer/notifications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lecturerId: user.id,
              actorId: user.id,
              recipientType: "lecturers",
              title: form.title.trim(),
              message: form.message.trim(),
            }),
          });
          const payload = await response.json();
          if (!response.ok || !payload.success) {
            throw new Error(payload.error || "Failed to send lecturer notification.");
          }

          setForm({ to: "", title: "", message: "" });
          await reloadDb?.();
          toast(`Notification sent to ${payload.recipientCount} lecturer${payload.recipientCount === 1 ? "" : "s"}.`, "success");
        } catch (error) {
          toast(error.message || "Failed to send notification.", "error");
        } finally {
          setSending(false);
        }

        return;
      }

      if (type === "user") {
        const lecturerRecipient = otherLecturers.find((entry) => entry.id === val);
        if (!lecturerRecipient) {
          toast("Select a lecturer from the list.", "error");
          return;
        }

        try {
          setSending(true);
          const response = await fetch(`${API_BASE}/api/lecturer/notifications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lecturerId: user.id,
              actorId: user.id,
              recipientType: "lecturer",
              recipientUserId: lecturerRecipient.id,
              title: form.title.trim(),
              message: form.message.trim(),
            }),
          });
          const payload = await response.json();
          if (!response.ok || !payload.success) {
            throw new Error(payload.error || "Failed to send lecturer notification.");
          }

          setForm({ to: "", title: "", message: "" });
          await reloadDb?.();
          toast(`Notification sent to ${payload.recipients?.[0]?.userName || "the lecturer"}.`, "success");
        } catch (error) {
          toast(error.message || "Failed to send notification.", "error");
        } finally {
          setSending(false);
        }

        return;
      }

      if (type !== "course") {
        toast("Lecturers can only message an assigned module or all lecturers.", "error");
        return;
      }

      const course = assignedModules.find((entry) => entry.id === val);
      if (!course) {
        toast("Select one of your assigned modules.", "error");
        return;
      }

      try {
        setSending(true);
        const response = await fetch(`${API_BASE}/api/lecturer/notifications`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lecturerId: user.id,
            actorId: user.id,
            recipientType: "students",
            courseId: course.id,
            title: form.title.trim(),
            message: form.message.trim(),
          }),
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.error || "Failed to send module notification.");
        }

        setForm({ to: "", title: "", message: "" });
        await reloadDb?.();
        toast(`Notification sent to ${payload.recipientCount} student${payload.recipientCount === 1 ? "" : "s"}.`, "success");
      } catch (error) {
        toast(error.message || "Failed to send notification.", "error");
      } finally {
        setSending(false);
      }

      return;
    }

    if (type === "course") {
      const enrolledStudents = db.users.filter((u) => u.role === "Student" && (u.courses || []).includes(val));
      const course = db.courses.find((c) => c.id === val);

      if (enrolledStudents.length === 0) {
        toast("No students are linked to that module/course.", "error");
        return;
      }

      const createdAt = new Date().toISOString();
      const scopedMessage = `${form.message}${form.message ? " " : ""}[Module: ${course?.code || val}]`;
      const tempList = [...db.notifications];
      const nextNotifications = enrolledStudents.map((student) => {
        const id = nextId("n", tempList);
        const notification = {
          id,
          fromUserId: user.id,
          toRole: "Student",
          toUserId: student.id,
          title: form.title,
          message: scopedMessage,
          createdAt,
          readBy: [],
        };
        tempList.push(notification);
        return notification;
      });

      setDb((d) => ({ ...d, notifications: [...d.notifications, ...nextNotifications] }));
      setForm({ to: "", title: "", message: "" });
      toast(`Notification sent to ${enrolledStudents.length} student${enrolledStudents.length === 1 ? "" : "s"}.`, "success");
      return;
    }

    const n = {
      id: nextId("n", db.notifications),
      fromUserId: user.id,
      toRole: type === "role" ? val : "All",
      toUserId: type === "user" ? val : null,
      title: form.title,
      message: form.message,
      createdAt: new Date().toISOString(),
      readBy: [],
    };
    setDb((d) => ({ ...d, notifications: [...d.notifications, n] }));
    setForm({ to: "", title: "", message: "" });
    toast("Notification sent.", "success");
  };

  const recipientOpts = user.role === "Lecturer"
    ? [
        { v: "role:Lecturer", l: "All Lecturers" },
        ...otherLecturers.map((entry) => ({ v: `user:${entry.id}`, l: `Lecturer: ${entry.name}` })),
        ...assignedModules.map((course) => ({ v: `course:${course.id}`, l: `Students in ${course.code} — ${course.name}` })),
      ]
    : isAdminOrScheduler
    ? [
        { v: "role:Student", l: "All Students" },
        { v: "role:Scheduler", l: "All Schedulers" },
        { v: "role:Lecturer", l: "All Lecturers" },
        ...db.courses.map((c) => ({ v: `course:${c.id}`, l: `Students in ${c.code} — ${c.name}` })),
      ]
    : [
        { v: "role:All", l: "Everyone" },
        { v: "role:Student", l: "All Students" },
        { v: "role:Lecturer", l: "All Lecturers" },
        { v: "role:Scheduler", l: "All Schedulers" },
        ...db.users.filter((u) => u.id !== user.id).map((u) => ({ v: `user:${u.id}`, l: `${u.name} (${u.role})` })),
      ];

  return (
    <div className="panel"><h3>Notify Users</h3>
      <div className="form-grid">
        <select value={form.to} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))}>
          <option value="">{user.role === "Lecturer" ? "Select recipient" : "Select recipient"}</option>
          {recipientOpts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        </select>
        <input placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        <input placeholder="Message" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} className="form-full" />
        <button className="btn btn-blue" onClick={send} disabled={sending}>{sending ? "Sending..." : "Send"}</button>
        {user.role === "Lecturer" && assignedModules.length === 0 && <div className="form-full" style={{ color: "var(--muted)", fontStyle: "italic" }}>No assigned modules are available for notification.</div>}
      </div>
    </div>
  );
}

// ─── Settings Tab ─────────────────────────────────────────────────────────────
function SettingsTab({ db, setDb, user, toast }) {
  const s = user.settings || {};
  const hasUploadedProof = Boolean(user.proofFileName || user.profile?.proofFile || user.proofUploadedAt || user.profile?.proofUploadedAt);
  const isStudentLocked = user.role === "Student" && user.status !== "VERIFIED";
  const signedInStudentNumber = user.role === "Student" ? (user.studentNumber || studentNumberFromEmail(user.email)) : "";
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [proofFile, setProofFile] = useState(null);
  const [proofStatus, setProofStatus] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);

  useEffect(() => {
    if (user.role !== "Student" || hasUploadedProof || !isStudentLocked) return;

    setDb((current) => {
      const exists = (current.notifications || []).some((entry) => (
        entry.toUserId === user.id && entry.title === "Proof of Registration Required"
      ));
      if (exists) return current;

      return {
        ...current,
        notifications: [
          {
            id: `n-por-required-${user.id}`,
            fromUserId: "system",
            toRole: "Student",
            toUserId: user.id,
            title: "Proof of Registration Required",
            message: "Upload your Proof of Registration to be verified and unlock your account access.",
            createdAt: new Date().toISOString(),
            readBy: [],
          },
          ...(current.notifications || []),
        ],
      };
    });
  }, [hasUploadedProof, isStudentLocked, setDb, user.id, user.role]);

  const toggle = (key) => {
    if (isStudentLocked && (key === "emailNotif" || key === "inAppNotif")) {
      toast("Verify your profile before changing notification settings.", "error");
      return;
    }
    setDb((d) => ({ ...d, users: d.users.map((u) => u.id === user.id ? { ...u, settings: { ...u.settings, [key]: !u.settings?.[key] } } : u) }));
    toast("Setting updated.", "success");
  };

  const changePassword = () => {
    if (pwForm.current !== user.password) { toast("Current password is incorrect.", "error"); return; }
    if (!pwForm.next) { toast("New password cannot be empty.", "error"); return; }
    if (pwForm.next !== pwForm.confirm) { toast("Passwords do not match.", "error"); return; }
    setDb((d) => ({ ...d, users: d.users.map((u) => u.id === user.id ? { ...u, password: pwForm.next } : u) }));
    setPwForm({ current: "", next: "", confirm: "" });
    toast("Password changed successfully.", "success");
  };

  const uploadProof = async () => {
    if (!proofFile) {
      toast("Choose your Proof of Registration file first.", "error");
      return;
    }

    if (!signedInStudentNumber) {
      toast("Student number is missing from this account.", "error");
      return;
    }

    setUploadingProof(true);
    setProofStatus("Scanning document...");

    try {
      const formData = new FormData();
      formData.append("proof", proofFile);
      formData.append("currentStudent", JSON.stringify({ id: user.id, email: user.email, studentNumber: signedInStudentNumber }));

      const response = await fetch(`${API_BASE}/api/student/verify-por`, {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        setProofStatus(payload.error || "Verification failed.");
        toast(payload.error || "Verification failed.", "error");
        return;
      }

      setDb((d) => ({
        ...d,
        users: d.users.map((u) => (
          u.id === user.id
            ? { 
                ...u,
                status: payload.status,
                proofFileName: payload.fileName,
                proofUploadedAt: payload.profile?.proofUploadedAt,
                profile: {
                  ...(u.profile || {}),
                  ...(payload.profile || {}),
                },
              }
            : u
        )),
      }));
      setProofStatus("Proof verified successfully.");
      setProofFile(null);
      toast("Proof of Registration verified.", "success");
    } catch (error) {
      setProofStatus(error.message);
      toast(error.message, "error");
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <>
      {isStudentLocked && !hasUploadedProof && (
        <div className="panel" style={{ borderLeft: "4px solid #ef4444", background: "#fff7f7" }}>
          <h3 style={{ marginBottom: ".5rem" }}>Verification Required</h3>
          <p style={{ fontSize: ".88rem", color: "var(--muted)", lineHeight: 1.65, marginBottom: ".75rem" }}>
            Your profile is pending verification. Module access and notification preferences will unlock once your Proof of Registration is validated.
          </p>
          <div className="field">
            <label>Proof of Registration</label>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setProofFile(e.target.files?.[0] || null)} />
          </div>
          <div className="field">
            <label>Student Number</label>
            <input value={signedInStudentNumber} disabled placeholder="Student number from account" />
          </div>
          <button className="btn btn-blue form-full" onClick={uploadProof} disabled={uploadingProof} style={{ marginBottom: ".9rem" }}>
            {uploadingProof ? "Verifying..." : "Upload & Verify"}
          </button>
          {proofStatus && <div className="info-msg" style={{ marginBottom: ".9rem" }}>{proofStatus}</div>}
          <div className="setting-row" style={{ opacity: .72 }}>
            <div>
              <div className="setting-label">Module Access</div>
              <div className="setting-sub">Locked until your student number is verified.</div>
            </div>
            <span className="badge badge-amber">Pending</span>
          </div>
        </div>
      )}
      {isStudentLocked && !hasUploadedProof && (
        <div className="info-msg" style={{ marginBottom: ".9rem" }}>
          Notification sent: Upload your Proof of Registration to be verified.
        </div>
      )}
      <div className="panel"><h3>Preferences</h3>
        {[
          { key: "emailNotif", label: "Email Notifications", sub: "Receive scheduling updates via email." },
          { key: "inAppNotif", label: "In-App Notifications", sub: "Show badge and bell alerts in the dashboard." },
          { key: "compact", label: "Compact Mode", sub: "Reduce padding for a denser view." },
        ].map(({ key, label, sub }) => (
          <div key={key} className="setting-row" style={isStudentLocked && (key === "emailNotif" || key === "inAppNotif") ? { opacity: .5 } : undefined}>
            <div><div className="setting-label">{label}</div><div className="setting-sub">{sub}</div></div>
            <label className="toggle">
              <input type="checkbox" checked={!!s[key]} disabled={isStudentLocked && (key === "emailNotif" || key === "inAppNotif")} onChange={() => toggle(key)} />
              <span className="slider" />
            </label>
          </div>
        ))}
      </div>
      <div className="panel"><h3>Change Password</h3>
        <div className="form-grid" style={{ maxWidth: 480 }}>
          <input type="password" placeholder="Current password" value={pwForm.current} onChange={(e) => setPwForm((f) => ({ ...f, current: e.target.value }))} className="form-full" />
          <input type="password" placeholder="New password" value={pwForm.next} onChange={(e) => setPwForm((f) => ({ ...f, next: e.target.value }))} />
          <input type="password" placeholder="Confirm new password" value={pwForm.confirm} onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))} />
          <button className="btn btn-blue form-full" onClick={changePassword}>Update Password</button>
        </div>
      </div>
    </>
  );
}

// ─── Courses Tab (Module Management) ─────────────────────────────────────────
function CoursesTab({ db, setDb, toast }) {
  const emptyForm = {
    code: "",
    name: "",
    totalStudents: "",
    weeklyHours: "",
    numGroups: "",
    faculty: "",
    academicCourseId: "",
    yearOfStudy: "",
    semesterType: "",
    types: { practical: false, theory: false },
  };
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [groupsVisible, setGroupsVisible] = useState(false);
  const [groups, setGroups] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);
  const [selectedFaculty, setSelectedFaculty] = useState("");

  const lecturers = db.users.filter((u) => u.role === "Lecturer");
  const academicCourses = db.academicCourses && db.academicCourses.length ? db.academicCourses : ACADEMIC_COURSES;
  const facultyCourseOptions = getFacultyCourseCatalog(academicCourses, form.faculty);
  const selectedAcademicCourse = academicCourses.find((entry) => entry.id === form.academicCourseId) || null;
  const availableYearOptions = YEAR_OF_STUDY_OPTIONS.filter((option) => {
    if (!selectedAcademicCourse) return false;
    return yearsForCourseDuration(selectedAcademicCourse.durationYears).includes(option.value);
  });
  const availableSemesterOptions = SEMESTER_TYPE_OPTIONS;

  const facultyModules = selectedFaculty
    ? db.courses.filter((course) => getCourseFaculty(course) === selectedFaculty)
    : [];

  const normalizeGroupStudents = (rows, totalStudents) => {
    const total = Math.max(0, parseInt(totalStudents, 10) || 0);
    const normalizedRows = rows.map((row, index) => ({
      ...row,
      groupName: String(row.groupName || `Group ${index + 1}`).trim() || `Group ${index + 1}`,
      students: Math.max(0, parseInt(row.students, 10) || 0),
      lecturerId: row.lecturerId || "",
    }));

    if (normalizedRows.length === 0) {
      return normalizedRows;
    }

    const currentTotal = normalizedRows.reduce((acc, row) => acc + row.students, 0);
    if (currentTotal === total) {
      return normalizedRows;
    }

    const balancedRows = normalizedRows.map((row) => ({ ...row }));

    if (currentTotal < total) {
      balancedRows[balancedRows.length - 1].students += total - currentTotal;
      return balancedRows;
    }

    let overflow = currentTotal - total;
    for (let index = balancedRows.length - 1; index >= 0 && overflow > 0; index -= 1) {
      const removable = Math.min(balancedRows[index].students, overflow);
      balancedRows[index].students -= removable;
      overflow -= removable;
    }

    return balancedRows;
  };

  const prepareGroups = () => {
    if (!form.code || !form.name || !form.totalStudents || !form.numGroups || !form.weeklyHours || !form.faculty || !form.academicCourseId || !form.yearOfStudy || !form.semesterType) {
      toast("Module code, name, faculty, course, year of study, semester, students, hours per week, and number of groups are required.", "error");
      return;
    }
    if (!form.types.practical && !form.types.theory) {
      toast("Select at least one type: Practical or Theory.", "error");
      return;
    }
    const count = Math.max(1, parseInt(form.numGroups, 10) || 1);
    const perGroup = Math.floor((parseInt(form.totalStudents, 10) || 0) / count);
    const remainder = Math.max(0, (parseInt(form.totalStudents, 10) || 0) - perGroup * count);
    setGroups(
      Array.from({ length: count }, (_, index) => ({
        id: index + 1,
        groupName: `Group ${index + 1}`,
        students: perGroup + (index < remainder ? 1 : 0),
        lecturerId: "",
      }))
    );
    setGroupsVisible(true);
  };

  const finalizeAdd = async () => {
    // Ensure required academic selections are present
    if (!form.faculty || !form.academicCourseId || !form.yearOfStudy || !form.semesterType) {
      toast("Please select Faculty, Course, Year of Study, and Semester Type before submitting.", "error");
      return;
    }
    const total = parseInt(form.totalStudents, 10) || 0;
    const normalizedGroups = normalizeGroupStudents(groups, total);
    const sum = normalizedGroups.reduce((acc, group) => acc + (parseInt(group.students, 10) || 0), 0);
    if (sum !== total) {
      toast(`Unable to balance groups to match total students (${total}).`, "error");
      return;
    }

     const modulePayload = {
       code: form.code.trim().toUpperCase(),
       name: form.name.trim(),
       groupSize: total,
       weeklyHours: Math.max(1, parseInt(form.weeklyHours, 10) || 1),
       numGroups: normalizedGroups.length,
       faculty: form.faculty.trim(),
       academicCourseId: form.academicCourseId,
       yearOfStudy: form.yearOfStudy,
       semesterType: form.semesterType,
       types: form.types,
       groups: normalizedGroups,
     };

    try {
      if (editId) {
        const response = await fetch(`${API_BASE}/api/admin/courses/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(modulePayload),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to update module.");
        }

        setDb((d) => ({
          ...d,
          courses: d.courses.map((c) => (c.id === editId ? { ...c, ...data.course, weeklyHours: modulePayload.weeklyHours } : c)),
        }));
        toast("Module updated.", "success");
        setEditId(null);
      } else {
        if (db.courses.some((c) => c.code === modulePayload.code)) { toast("Module code already exists.", "error"); return; }

        const response = await fetch(`${API_BASE}/api/admin/courses`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(modulePayload),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to add module.");
        }

        setDb((d) => ({ ...d, courses: [...d.courses, { ...data.course, weeklyHours: modulePayload.weeklyHours }] }));
        toast("Module added.", "success");
      }

      setForm(emptyForm);
      setGroups([]);
      setGroupsVisible(false);
      setSelectedModule(null);
      setSelectedFaculty(modulePayload.faculty);
    } catch (error) {
      toast(error.message, "error");
    }
  };

  const startEdit = (c) => {
    setEditId(c.id);
     setForm({
       code: c.code,
       name: c.name,
       totalStudents: String(c.groupSize || ""),
       weeklyHours: String(c.weeklyHours || ""),
       numGroups: String(c.numGroups || ""),
       faculty: c.faculty || "",
       academicCourseId: c.academicCourseId || "",
       yearOfStudy: c.yearOfStudy || "",
       semesterType: c.semesterType || "",
       types: c.types || { practical: false, theory: false },
     });
    setGroups(c.groups ? c.groups.map((group, index) => ({ id: index + 1, groupName: group.groupName || `Group ${index + 1}`, students: String(group.students || 0), lecturerId: group.lecturerId || "" })) : []);
    setGroupsVisible(Boolean(c.groups && c.groups.length));
  };

  const del = async (id) => {
    if (getAutoAllocations(db).some((a) => a.courseId === id)) { toast("Cannot delete: module has existing timetable sessions.", "error"); return; }

    try {
      const response = await fetch(`${API_BASE}/api/admin/courses/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to delete module.");
      }

      setDb((d) => ({ ...d, courses: d.courses.filter((c) => c.id !== id) }));
      toast("Module removed.", "success");
      if (selectedModule?.id === id) setSelectedModule(null);
    } catch (error) {
      toast(error.message, "error");
    }
  };

  const cancel = () => { setEditId(null); setForm(emptyForm); setGroups([]); setGroupsVisible(false); };
  const updateGroup = (index, key, value) => setGroups((g) => g.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  const toggleModuleDetails = (module) => setSelectedModule((current) => (current?.id === module.id ? null : module));
  const openFaculty = (faculty) => {
    setSelectedFaculty(faculty);
    setSelectedModule(null);
  };

  return (
    <>
      <div className="panel" style={{ borderLeft: "4px solid var(--blue)", background: "#f0f6ff" }}>
        <h3 style={{ marginBottom: ".5rem" }}>About Module Management</h3>
        <p style={{ fontSize: ".88rem", color: "var(--muted)", lineHeight: 1.65, marginBottom: ".8rem" }}>
          This page is used to manage academic modules that require venue scheduling. Module details are used by the Scheduler when allocating venues to ensure the right room is matched to each module.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: ".5rem" }}>
          {[
            { icon: "academic", label: "Module code & name" },
            { icon: "home", label: "Faculty & course" },
            { icon: "timetable", label: "Year & semester" },
            { icon: "user", label: "Assigned lecturer" },
            { icon: "users", label: "Registered students" },
            { icon: "overview", label: "Groups" },
            { icon: "gear", label: "Practical / Theory" },
          ].map((f) => (
            <div key={f.label} style={{ display: "flex", alignItems: "center", gap: ".5rem", fontSize: ".82rem", color: "var(--ink)", background: "white", border: "1px solid var(--line)", borderRadius: "8px", padding: ".4rem .75rem" }}>
              <SystemIcon name={f.icon} size={15} style={{ color: "var(--blue)" }} /><span>{f.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-row">
          <h3>{editId ? "Edit Module" : "Add New Module"}</h3>
          {editId && <button className="btn btn-outline btn-sm" onClick={cancel}>Cancel</button>}
        </div>
        <div className="form-grid">
          <input placeholder="Module code (e.g. CSC301)" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} />
          <input placeholder="Name of the module" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <input type="number" placeholder="Number of students (registered for this module)" value={form.totalStudents} min={0} onChange={(e) => setForm((f) => ({ ...f, totalStudents: e.target.value }))} />
          <input type="number" placeholder="Hours per week" value={form.weeklyHours} min={1} onChange={(e) => setForm((f) => ({ ...f, weeklyHours: e.target.value }))} />
          <input type="number" placeholder="Number of groups" value={form.numGroups} min={1} onChange={(e) => setForm((f) => ({ ...f, numGroups: e.target.value }))} />
          <select
            name="faculty"
            aria-label="Faculty"
            value={form.faculty}
            onChange={(e) => setForm((f) => ({ ...f, faculty: e.target.value, academicCourseId: "", yearOfStudy: "", semesterType: "" }))}
          >
            <option value="">Select Faculty</option>
            {FACULTIES.map((fac) => (
              <option key={fac.id} value={fac.id}>{fac.label}</option>
            ))}
          </select>

          <select
            name="academicCourseId"
            aria-label="Course"
            value={form.academicCourseId}
            onChange={(e) => setForm((f) => ({ ...f, academicCourseId: e.target.value, yearOfStudy: "", semesterType: "" }))}
            disabled={!form.faculty}
          >
            <option value="">Select Course</option>
            {facultyCourseOptions.map((courseOption) => (
              <option key={courseOption.id} value={courseOption.id}>{courseOption.name} ({courseOption.durationYears} year{courseOption.durationYears > 1 ? "s" : ""})</option>
            ))}
          </select>

          <select
            name="yearOfStudy"
            aria-label="Year of Study"
            value={form.yearOfStudy}
            onChange={(e) => setForm((f) => ({ ...f, yearOfStudy: e.target.value }))}
            disabled={!form.academicCourseId}
          >
            <option value="">Select Year of Study</option>
            {availableYearOptions.map((yearOption) => (
              <option key={yearOption.value} value={yearOption.value}>{yearOption.label}</option>
            ))}
          </select>

          <select
            name="semesterType"
            aria-label="Semester Type"
            value={form.semesterType}
            onChange={(e) => setForm((f) => ({ ...f, semesterType: e.target.value }))}
            disabled={!form.yearOfStudy}
          >
            <option value="">Select Semester Type</option>
            {availableSemesterOptions.map((semesterOption) => (
              <option key={semesterOption.value} value={semesterOption.value}>{semesterOption.label}</option>
            ))}
          </select>
          <div style={{ display: "flex", alignItems: "center", gap: ".6rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: ".45rem", cursor: "pointer" }}>
              <input type="checkbox" checked={form.types.practical} onChange={(e) => setForm((f) => ({ ...f, types: { ...f.types, practical: e.target.checked } }))} /> Practical
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: ".45rem", cursor: "pointer" }}>
              <input type="checkbox" checked={form.types.theory} onChange={(e) => setForm((f) => ({ ...f, types: { ...f.types, theory: e.target.checked } }))} /> Theory
            </label>
          </div>
          <button className="btn btn-blue" onClick={prepareGroups}>{editId ? "Update Module" : "Add Module"}</button>
        </div>

        {groupsVisible && (
          <div style={{ marginTop: ".8rem" }}>
            <div className="panel" style={{ padding: ".8rem" }}>
              <h4 style={{ marginBottom: ".6rem" }}>Define Groups ({groups.length})</h4>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Group name</th>
                      <th>Number of students</th>
                      <th>Assign lecturer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group, index) => (
                      <tr key={group.id}>
                        <td><input value={group.groupName} onChange={(e) => updateGroup(index, "groupName", e.target.value)} /></td>
                        <td><input type="number" min={0} value={group.students} onChange={(e) => updateGroup(index, "students", e.target.value)} /></td>
                        <td>
                          <select value={group.lecturerId} onChange={(e) => updateGroup(index, "lecturerId", e.target.value)}>
                            <option value="">Select lecturer</option>
                            {lecturers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: ".6rem", textAlign: "right" }}>
                <button className="btn btn-outline" onClick={() => { setGroupsVisible(false); setGroups([]); }}>{editId ? "Cancel" : "Abort"}</button>
                <button className="btn btn-blue" style={{ marginLeft: ".6rem" }} onClick={finalizeAdd}>Add</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-row">
          <h3>Faculties ({FACULTIES.length})</h3>
          {selectedFaculty && <button className="btn btn-outline btn-sm" onClick={() => { setSelectedFaculty(""); setSelectedModule(null); }}>Back to Faculties</button>}
        </div>

        {!selectedFaculty ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: ".75rem" }}>
            {FACULTIES.map((fac) => {
              const count = db.courses.filter((course) => getCourseFaculty(course) === fac.id).length;
              return (
                <button
                  key={fac.id}
                  className="module-card"
                  style={{ textAlign: "left", width: "100%", border: "1px solid var(--line)", cursor: "pointer" }}
                  onClick={() => openFaculty(fac.id)}
                >
                  <strong style={{ display: "block", marginBottom: ".25rem" }}>{fac.label}</strong>
                  <p style={{ margin: 0, color: "var(--muted)", fontSize: ".84rem" }}>{count} module{count > 1 ? "s" : ""}</p>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="panel" style={{ marginTop: 0, background: "#f8fbff" }}>
              <h4 style={{ marginBottom: ".35rem" }}>{FACULTIES.find((f) => f.id === selectedFaculty)?.label}</h4>
              <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Modules under this faculty are shown below.</p>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Module Name</th>
                    <th>Course</th>
                    <th>Year</th>
                    <th>Semester</th>
                    <th>Faculty</th>
                    <th>Lecturer</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {facultyModules.map((c) => {
                    const allocCount = getAutoAllocations(db).filter((a) => a.courseId === c.id).length;
                    const lecturerNames = [...new Set((c.groups || []).map((group) => group.lecturerId).filter(Boolean))]
                      .map((id) => db.users.find((u) => u.id === id)?.name)
                      .filter(Boolean);
                    const courseLabel = academicCourses.find((entry) => entry.id === c.academicCourseId)?.name || "-";
                    const isSelected = selectedModule?.id === c.id;

                    return (
                      <Fragment key={c.id}>
                        <tr>
                          <td style={{ cursor: "pointer" }} onClick={() => toggleModuleDetails(c)}><span className="badge badge-blue" style={{ cursor: "pointer" }}>{c.code}</span></td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: ".88rem" }}>{c.name}</div>
                            {allocCount > 0 && <div style={{ fontSize: ".74rem", color: "var(--muted)", marginTop: ".1rem" }}>{allocCount} allocation{allocCount > 1 ? "s" : ""}</div>}
                          </td>
                          <td>{courseLabel}</td>
                          <td>{toYearLabel(c.yearOfStudy)}</td>
                          <td>{c.semesterType || "-"}</td>
                          <td>{FACULTIES.find((f) => f.id === c.faculty)?.label || "—"}</td>
                          <td>{lecturerNames.length > 0 ? lecturerNames.join(", ") : "—"}</td>
                          <td>
                            <div className="btn-row">
                              <button className="btn btn-outline btn-sm" onClick={() => startEdit(c)}>Edit</button>
                              <button className="btn btn-danger btn-sm" onClick={() => del(c.id)}>Delete</button>
                            </div>
                          </td>
                        </tr>

                        {isSelected && (
                          <tr>
                            <td colSpan={8} style={{ padding: 0, borderBottom: "1px solid var(--line)" }}>
                              <div className="module-detail-shell">
                                <div className="module-detail-top">
                                  <div>
                                    <div className="module-detail-code">Module Code</div>
                                    <div className="module-detail-code-value">{c.code}</div>
                                  </div>
                                  <button className="btn btn-outline btn-sm" onClick={() => setSelectedModule(null)}>Close</button>
                                </div>

                                <div className="module-detail-grid">
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Module Name</div>
                                    <div className="module-detail-stat-value">{c.name}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Faculty</div>
                                    <div className="module-detail-stat-value">{FACULTIES.find((f) => f.id === c.faculty)?.label || c.facultyName || "—"}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Course</div>
                                    <div className="module-detail-stat-value">{academicCourses.find((entry) => entry.id === c.academicCourseId)?.name || "—"}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Year of Study</div>
                                    <div className="module-detail-stat-value">{toYearLabel(c.yearOfStudy)}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Semester Type</div>
                                    <div className="module-detail-stat-value">{c.semesterType || "—"}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Total Students</div>
                                    <div className="module-detail-stat-value">{c.groupSize}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Hours Per Week</div>
                                    <div className="module-detail-stat-value">{c.weeklyHours || 1}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Number of Groups</div>
                                    <div className="module-detail-stat-value">{c.numGroups || (c.groups && c.groups.length) || "—"}</div>
                                  </div>
                                  <div className="module-detail-stat">
                                    <div className="module-detail-stat-label">Type</div>
                                    {c.types ? (
                                      <span className="badge badge-teal module-detail-badge">{c.types.practical && c.types.theory ? "Practical + Theory" : c.types.practical ? "Practical" : "Theory"}</span>
                                    ) : <span className="badge" style={{ background: "#f1f5f9", color: "var(--muted)" }}>—</span>}
                                  </div>
                                </div>

                                {c.groups && c.groups.length > 0 ? (
                                  <div style={{ marginTop: ".35rem" }}>
                                    <div className="module-detail-table">
                                      <table style={{ fontSize: ".85rem" }}>
                                        <thead>
                                          <tr>
                                            <th>Group Name</th>
                                            <th>Students</th>
                                            <th>Assigned Lecturer</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {c.groups.map((group, index) => {
                                            const groupLecturer = db.users.find((u) => u.id === group.lecturerId);
                                            return (
                                              <tr key={index}>
                                                <td style={{ fontWeight: 600 }}>{group.groupName}</td>
                                                <td>{group.students}</td>
                                                <td>{groupLecturer ? groupLecturer.name : "—"}</td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="module-detail-note">No groups defined for this module yet.</p>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {!facultyModules.length && (
                    <tr><td colSpan={8} style={{ color: "var(--muted)", fontStyle: "italic" }}>No modules found under this faculty.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ─── Dashboard Shell ──────────────────────────────────────────────────────────
function Dashboard({ db, setDb, userId, onLogout, loadDb }) {
  const user = db.users.find((u) => u.id === userId);
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [conflictFocusIds, setConflictFocusIds] = useState([]);
  const tabs = roleTabs[user?.role] || [];

  const showToast = useCallback((msg, type = "success", duration = 3000) => setToast({ msg, type, duration }), []);

  useEffect(() => {
    if (user && !tabs.includes(tab)) {
      setTab(tabs[0] || "overview");
    }
  }, [tab, tabs, user]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [tab]);

  const unread = db.notifications.filter((n) =>
    (n.toRole === "All" || n.toRole === user?.role || n.toUserId === user?.id) && !n.readBy.includes(userId)
  ).length;

  if (!user) return null;

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setMobileNavOpen(false);
  };

  const renderContent = () => {
    if (tab === "overview") {
      if (user.role === "Admin") return <AdminOverview db={db} />;
      if (user.role === "Scheduler") {
        return (
          <SchedulerOverview
            db={db}
            setTab={handleTabChange}
            onConflictRedirect={(ids) => {
              setConflictFocusIds(ids);
              handleTabChange("allocations");
            }}
          />
        );
      }
      if (user.role === "Lecturer") return <LecturerOverview db={db} user={user} setTab={handleTabChange} />;
      return <StudentOverview db={db} user={user} />;
    }
    if (tab === "venues") return <VenuesTab db={db} setDb={setDb} toast={showToast} />;
    if (tab === "users") return <UsersTab db={db} setDb={setDb} toast={showToast} />;
    if (tab === "courses") return <CoursesTab db={db} setDb={setDb} toast={showToast} />;
    if (tab === "faculties") return <FacultyManagement db={db} setDb={setDb} user={user} toast={showToast} />;
    if (tab === "academicCourses") return <AcademicCourseManagement db={db} setDb={setDb} user={user} toast={showToast} />;
    if (tab === "allocations") return <AllocationsTab db={db} setDb={setDb} toast={showToast} userId={userId} conflictFocusIds={conflictFocusIds} onConflictFocusHandled={() => setConflictFocusIds([])} />;
    if (tab === "reports") return <ReportsTab db={db} />;
    if (tab === "archives") return <ArchivesTab db={db} />;
    if (tab === "modules") return <ModulesTab db={db} user={user} />;
    if (tab === "room-request") return <RoomRequestTab db={db} setDb={setDb} user={user} toast={showToast} />;
    if (tab === "room-requests") return <RoomRequestsManagementTab db={db} setDb={setDb} user={user} toast={showToast} />;
    if (tab === "timetable") return <TimetableTab db={db} user={user} />;
    if (tab === "notifications") return <LabSyncNotifications db={db} setDb={setDb} user={user} toast={showToast} />;
    if (tab === "notify") return <NotifyTab db={db} setDb={setDb} user={user} toast={showToast} reloadDb={loadDb} />;
    if (tab === "settings") return <SettingsTab db={db} setDb={setDb} user={user} toast={showToast} />;
    return null;
  };

  return (
    <div className={`dash-shell ${mobileNavOpen ? "nav-open" : ""}`}>
      {mobileNavOpen && <button className="dash-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <Sidebar user={user} tab={tab} setTab={handleTabChange} onLogout={onLogout} unread={unread} sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} isMobileNavOpen={mobileNavOpen} />
      <div className="main-area">
        <div className="topbar">
          <div className="topbar-left">
            <button className="topbar-menu-btn" type="button" onClick={() => setMobileNavOpen((open) => !open)} aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileNavOpen}>
              <SystemIcon name="menu" size={18} />
            </button>
            <div className="topbar-title">{tabMeta[tab]?.label}</div>
          </div>
          <div className="topbar-right">
            <div className="avatar-wrapper">
              <div className={`avatar clickable`} onClick={() => setShowProfileModal(!showProfileModal)}>{initials(user.name)}</div>
              {showProfileModal && user && (user.role === 'Student' ? (
                <StudentProfileModal user={user} onClose={() => setShowProfileModal(false)} />
              ) : (
                <UserProfileModal user={user} onClose={() => setShowProfileModal(false)} />
              ))}
            </div>
          </div>
        </div>
        <div className="content">{renderContent()}</div>
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} duration={toast.duration} onDone={() => setToast(null)} />}
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [db, setDb] = useState(null);
  const [userId, setUserId] = useState(null);

  const mergeById = useCallback((primary = [], secondary = []) => {
    const map = new Map();
    [...secondary, ...primary].forEach((item) => {
      if (item && item.id) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, []);

  const mergeRuntimeState = useCallback((base, current) => {
    if (!current) return base;
    return {
      ...base,
      notifications: (base.notifications || []).map((bn) => {
        const cn = (current.notifications || []).find((n) => n.id === bn.id);
        if (cn && cn.readBy) {
          // Preserve the local readBy status from current state
          return { ...bn, readBy: cn.readBy };
        }
        return bn;
      }),
      roomRequests: mergeById(base.roomRequests || [], current.roomRequests || []),
    };
  }, [mergeById]);

  const loadDb = useCallback(() => {
    return fetch(`${API_BASE}/api/db`)
      .then((response) => response.json())
      .then((payload) => {
        const base = normalizeAuthDb(payload);
        try {
          const stored = JSON.parse(localStorage.getItem(PERSIST_KEY) || "null");
          if (Array.isArray(stored) && stored.length) {
            base.allocations = [
              ...base.allocations.filter((a) => a.generatedBy !== "auto" || !stored.some((s) => s.id === a.id)),
              ...stored,
            ];
          }
        } catch (e) {}
        setDb((current) => mergeRuntimeState(base, current));
      })
      .catch(() => {
        const base = normalizeAuthDb(initDb());
        try {
          const stored = JSON.parse(localStorage.getItem(PERSIST_KEY) || "null");
          if (Array.isArray(stored) && stored.length) base.allocations = [...base.allocations.filter((a) => a.generatedBy !== "auto"), ...stored];
        } catch (e) {}
        setDb((current) => mergeRuntimeState(base, current));
      });
  }, [mergeRuntimeState]);

  useEffect(() => {
    loadDb();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const timer = setInterval(() => {
      loadDb();
    }, 15000);

    return () => clearInterval(timer);
  }, [userId, loadDb]);

  if (!db) {
    return (
      <div className="cc-app" style={{ alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ background: "white", borderRadius: 16, padding: "1.5rem 1.8rem", boxShadow: "0 12px 48px rgba(11,42,92,0.14)" }}>
          Loading LabSync...
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      <div className="cc-app">
        {userId
          ? <Dashboard db={db} setDb={setDb} userId={userId} onLogout={() => setUserId(null)} loadDb={loadDb} />
          : <Login db={db} setDb={setDb} onLogin={setUserId} />}
      </div>
    </>
  );
}
