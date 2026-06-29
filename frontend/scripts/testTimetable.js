// Quick test for slot overlap and snapTimes logic
const SLOTS = [
  { label: "08:00", end: "09:30" },
  { label: "09:30", end: "11:00" },
  { label: "11:00", end: "12:30" },
  { label: "12:30", end: "14:00" },
  { label: "14:00", end: "15:30" },
  { label: "15:30", end: "17:00" },
];

const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const overlaps = (a0, a1, b0, b1) => toMin(a0) < toMin(b1) && toMin(b0) < toMin(a1);

const snapTimes = (start, end) => {
  if (!start || !end) return { start, end };
  const sMin = toMin(start);
  let slotIdx = SLOTS.findIndex((slot) => toMin(slot.label) === sMin);
  if (slotIdx < 0) {
    slotIdx = SLOTS.findIndex((slot) => sMin >= toMin(slot.label) && sMin < toMin(slot.end));
  }
  if (slotIdx < 0) {
    slotIdx = SLOTS.reduce((best, slot, idx) => Math.abs(toMin(slot.label) - sMin) < Math.abs(toMin(SLOTS[best].label) - sMin) ? idx : best, 0);
  }
  return { start: SLOTS[slotIdx].label, end: SLOTS[slotIdx].end };
};

const tests = [
  { start: "08:00", end: "09:30", desc: "Exact match slot 0" },
  { start: "09:15", end: "10:45", desc: "Should overlap slot 1 (09:30-11:00) — start within slot 0/1 boundary" },
  { start: "11:30", end: "13:00", desc: "Overlaps slot 2 (11:00-12:30) and slot 3 (12:30-14:00) — first match should be slot 2" },
  { start: "15:00", end: "16:30", desc: "Should overlap slot 5 (15:30-17:00) and possibly slot 4 depending on start; snap should choose nearest slot start" },
  { start: "07:30", end: "08:45", desc: "Outside window — snap will pick nearest start (08:00)" },
];

console.log("SLOTS:"); SLOTS.forEach((s,i)=>console.log(i, s.label, "-", s.end));
console.log('\nRunning overlap detection and snapping:\n');

tests.forEach((t) => {
  const slotIndex = SLOTS.findIndex((slot) => overlaps(slot.label, slot.end, t.start, t.end));
  const snapped = snapTimes(t.start, t.end);
  console.log(`Test: ${t.desc}`);
  console.log(`  Allocation: ${t.start} - ${t.end}`);
  console.log(`  Overlap slotIndex: ${slotIndex} ${slotIndex >=0 ? `(${SLOTS[slotIndex].label}-${SLOTS[slotIndex].end})` : "(none)"}`);
  console.log(`  Snapped: ${snapped.start} - ${snapped.end}`);
  console.log('');
});
