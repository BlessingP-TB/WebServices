import fs from 'fs';
import path from 'path';
import { scheduleTimetable, UniversityTimetableScheduler } from '../frontend/src/lib/universityScheduler.js';

// Try to load a sample DB used by frontend (if exists)
let db = null;
try {
  const dbPath = path.resolve('frontend','src','db.json');
  if (fs.existsSync(dbPath)) {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  }
} catch (e) {}

// Fallback: build a small fixture reading from frontend App's inlined data
import { readFileSync } from 'fs';
const appFile = path.resolve('frontend','src','App.jsx');
let fixture = { courses: [], venues: [], users: [], allocations: [] };
try {
  const content = readFileSync(appFile, 'utf8');
  // not trying to parse React; just attempt to extract arrays in global scope is hard.
} catch(e) {}

// As fallback, use backend data if available
try {
  const backendDbPath = path.resolve('backend','src','data.js');
  if (fs.existsSync(backendDbPath)) {
    // Not executing, but attempt to require if it's commonjs
  }
} catch(e) {}

// Build minimal config by scanning files for courses/venues/users JSON-like content
// For now, build a lightweight random fixture to exercise scheduler
const rand = (n)=>Math.max(1,n?Math.floor(Math.random()*n):3);

const makeFixture = () => {
  const venues = [
    { id: 'v1', name: 'Hall A', capacity: 120, type: 'Lecture', hasComputers:false },
    { id: 'v2', name: 'Lab 1', capacity: 40, type: 'Lab', hasComputers:true },
    { id: 'v3', name: 'Hall B', capacity: 80, type: 'Lecture', hasComputers:false },
  ];
  const users = [
    { id: 'lec1', name: 'Dr A', role: 'Lecturer' },
    { id: 'lec2', name: 'Dr B', role: 'Lecturer' },
    { id: 'lec3', name: 'Dr C', role: 'Lecturer' },
  ];
  const courses = [];
  for (let i=1;i<=12;i++) {
    const id = `C${i}`;
    const code = `PPAI15D${i}`;
    courses.push({ id, code, name: `Course ${i}`, weeklyHours: String( (i%3)+1 ), groups: [{ id: `${id}-g1`, groupName: 'Group 1' }], yearOfStudy: '1', semesterType: 'S1' });
  }
  // add PPAI15D as a specific example with group 3
  courses.push({ id: 'PPAI15D', code: 'PPAI15D', name:'PPAI15D', weeklyHours:'3', groups:[{id:'PPAI15D-g3', groupName:'Group 3'}], yearOfStudy:'1', semesterType:'S1' });
  const allocations = [];
  return { venues, users, courses, allocations };
}

const fixtureData = makeFixture();

const config = {
  courses: fixtureData.courses,
  venues: fixtureData.venues,
  lecturers: fixtureData.users,
  baseAllocations: [],
  selectedFaculty: 'TestFaculty',
  selectedYearOfStudy: '1',
  selectedSemesterType: 'S1',
  days: ['Mon','Tue','Wed','Thu','Fri'],
  slots: [
    { label: '08:00', end: '09:00' },{ label: '09:00', end: '10:00' },{ label: '10:00', end: '11:00' },{ label: '11:00', end: '12:00' },
    { label: '12:00', end: '13:00' },{ label: '13:00', end: '14:00' },{ label: '14:00', end: '15:00' },{ label: '15:00', end: '16:00' },{ label: '16:00', end: '17:00' }
  ],
  onProgress: ({phase,message})=>{ /* console.log(phase,message) */ }
};

function validateTimetableConflicts(allocations) {
  const byGroup = new Map();
  const byLecturer = new Map();
  const byVenue = new Map();
  const moduleGroupDay = new Map();
  const conflicts = [];
  for (const a of allocations) {
    const slotKey = `${a.date}::${a.startTime}::${a.endTime}`;
    // group
    const gk = `${a.groupId}::${slotKey}`;
    if (!byGroup.has(gk)) byGroup.set(gk, []);
    byGroup.get(gk).push(a);
    // lecturer
    if (a.lecturerId) {
      const lk = `${a.lecturerId}::${slotKey}`;
      if (!byLecturer.has(lk)) byLecturer.set(lk, []);
      byLecturer.get(lk).push(a);
    }
    // venue
    if (a.venueId) {
      const vk = `${a.venueId}::${slotKey}`;
      if (!byVenue.has(vk)) byVenue.set(vk, []);
      byVenue.get(vk).push(a);
    }
    // module+group per day
    const mgk = `${a.courseId}::${a.groupId}::${a.date}`;
    if (!moduleGroupDay.has(mgk)) moduleGroupDay.set(mgk, []);
    moduleGroupDay.get(mgk).push(a);
  }
  for (const [k,v] of byGroup) if (v.length>1) conflicts.push({type:'group', key:k, items:v});
  for (const [k,v] of byLecturer) if (v.length>1) conflicts.push({type:'lecturer', key:k, items:v});
  for (const [k,v] of byVenue) if (v.length>1) conflicts.push({type:'venue', key:k, items:v});
  for (const [k,v] of moduleGroupDay) if (v.length>1) conflicts.push({type:'moduleGroupDay', key:k, items:v});
  return conflicts;
}

(async ()=>{
  const runs = 6;
  for (let i=0;i<runs;i++) {
    console.log(`\n--- Run ${i+1} ---`);
    try {
      const res = scheduleTimetable(config);
      const allocs = res.allocations || [];
      console.log(`Placed allocations: ${allocs.length}`);
      const conflicts = validateTimetableConflicts(allocs);
      if (conflicts.length===0) {
        console.log('No conflicts detected.');
      } else {
        console.error('Conflicts:', JSON.stringify(conflicts, null, 2));
      }
      // show PPAI15D Group 3
      const problematic = allocs.filter(a=>a.courseId==='PPAI15D' && (a.groupId==='PPAI15D-g3' || (Array.isArray(a.groupIds) && a.groupIds.includes('PPAI15D-g3'))));
      console.log('PPAI15D Group 3 allocations:', JSON.stringify(problematic, null, 2));
    } catch (e) {
      console.error('Generation error:', e && e.stack ? e.stack : e);
    }
  }
})();
