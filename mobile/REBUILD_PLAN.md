# LabSync Mobile Rebuild Plan

Goal: fully align the mobile app with the LabSync web UI and functionality. This document records the audit findings, high-level plan, and immediate actions I'm taking now.

## Current state (summary)
- Mobile app is partially functional and matches some backend flows (auth, generate/save timetable) but lacks consistent styling and many UI details from web.
- Themed tokens were partially copied to `mobile/src/theme.js` and many screens now use shared UI primitives, but the system is not yet a full parity with web.
- Key work already done: central theme, `PrimaryButton`/`Card`, `ScreenWrapper`, `TimetableGrid`, and a number of screens refactored to use them.

## Missing / inconsistent items (high level)
- Exact design token parity (fonts, sizes, full palette)
- Icons and iconography (TabBar, headers, actions)
- Modal and form system (consistent headers, validations, keyboard handling)
- Grid timetable interactions and polished list/grid views
- Web-like navigation and header actions
- Accessibility and animations to match web transitions
- Full QA of API flows on-device (save/publish, role restrictions, error handling)

## Rebuild approach (full rebuild, iterative phases)
1. Audit & extract exact design tokens from `frontend/src/index.css` and `frontend/src/App.jsx` (colors, fonts, radii, shadows, spacing). Produce a single `mobile/src/theme.js` matching web tokens. (In progress / partly done)
2. Create a component library in `mobile/src/components` with: `Button`, `Card`, `Modal`, `Form` primitives, `Icon` wrapper, `ScreenWrapper`, `TimetableGrid`, and small utilities. Replace all inline styles with tokens.
3. Reorganize screens under `mobile/src/screens` and standardize props (`db`, `user`, `loadDb`, `API_BASE`). Keep `mobile/App.js` as the entry but simplify navigation to a single router component.
4. Implement an `icons` strategy — prefer `react-native-svg`/`@expo/vector-icons` by adding a compatibility layer. If install isn't possible immediately, provide inline fallback icons.
5. Rebuild critical flows to exact parity: Auth, Dashboard (overview cards), Timetable (grid + detail), Courses, Venues, Faculty, Notifications, Profile. Reuse scheduler code and server endpoints already added (`save-timetable`, `publish-timetable-allocations`).
6. QA pass: Expo on-device testing, API error handling, role restrictions (Admin blocked with a professional screen), accessibility.
7. Polish: animations, transitions, spacing, typography, and create a final delivery note listing all changes and files.

## Immediate actions performed now
- Created centralized theme tokens (updated `mobile/src/theme.js`).
- Added shared UI primitives: `mobile/components/UI.js` (`PrimaryButton`, `Card`).
- Added `ScreenWrapper`, `TimetableGrid`, and refactored several screens to use them.
- Fixed a JSX syntax error in `Notifications.js` and restarted Expo Metro bundler (confirmed Metro started on port 8094).

## Next immediate steps (this run)
1. Complete audit: create an exact token mapping from web CSS and list delta values. (I'll extract tokens programmatically from `frontend/src/App.jsx`.)
2. Build the component index to centralize exports (so screens import from a single place).
3. Replace remaining plain RN `Button` usages with `PrimaryButton` and ensure modals use consistent header components.

## Timeline estimate
- Audit & token extraction: 1–2 hours
- Component library + core screens rebuild: 1–2 days (iterative)
- QA & bug-fix pass: 0.5–1 day

If you'd like me to proceed with the full rebuild now, I will continue by extracting exact CSS tokens from the frontend and applying them to the mobile theme, then finishing the component library and migrating screens.
