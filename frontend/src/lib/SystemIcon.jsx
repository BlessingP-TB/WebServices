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
  pencil: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0 0-3l-1-1a2.1 2.1 0 0 0-3 0L4 16v4Zm13-13 3 3",
  search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm9 2-4.35-4.35",
  filter: "M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z",
  refreshCcw: "M3 12a9 9 0 0 1 15-6l2-2v6h-6l2-2A7 7 0 1 0 19 12",
  check: "M20 6 9 17l-5-5",
  logout: "M10 17l5-5-5-5M15 12H3",
}

export function SystemIcon({ name, size = 18, className = "", style = {}, title }) {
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