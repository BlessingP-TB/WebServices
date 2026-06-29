import { scheduleTimetable } from './frontend/src/lib/universityScheduler.js';

// Create a scenario where some sessions will fail to allocate
const config = {
  courses: [
    // Many courses
    { 
      id: 'C1', 
      code: 'PRG315', 
      name: 'Programming III',
      weeklyHours: '8',  // 8 hours per week - hard to fit
      yearOfStudy: '3',
      semesterType: 'S1',
      groups: [
        { id: 'C1-g1', groupName: 'Group A', size: 50 },
        { id: 'C1-g2', groupName: 'Group B', size: 50 }
      ]
    },
    { 
      id: 'C2', 
      code: 'CFA115D', 
      name: 'Computer Forensics',
      weeklyHours: '6',
      yearOfStudy: '1',
      semesterType: 'S1',
      groups: [
        { id: 'C2-g1', groupName: 'KA', size: 60 },
        { id: 'C2-g2', groupName: 'KB', size: 60 }
      ]
    },
    { 
      id: 'C3', 
      code: 'DBS310', 
      name: 'Database Systems',
      weeklyHours: '6',
      yearOfStudy: '3',
      semesterType: 'S1',
      groups: [
        { id: 'C3-g1', groupName: 'Group A', size: 50 },
        { id: 'C3-g2', groupName: 'Group B', size: 50 },
        { id: 'C3-g3', groupName: 'Group C', size: 50 }
      ]
    },
    { 
      id: 'C4', 
      code: 'NET320', 
      name: 'Networking',
      weeklyHours: '4',
      yearOfStudy: '2',
      semesterType: 'S1',
      groups: [
        { id: 'C4-g1', groupName: 'Group X', size: 40 }
      ]
    }
  ],
  venues: [
    // Only 1 lecture hall
    { id: 'v1', name: 'Hall A', capacity: 100, type: 'Lecture Hall', hasComputers: false },
  ],
  lecturers: [
    { id: 'lec1', name: 'Dr A', role: 'Lecturer' },
    { id: 'lec2', name: 'Dr B', role: 'Lecturer' },
  ],
  baseAllocations: [],
  days: ['Monday', 'Tuesday'],  // Only 2 days
  slots: [
    { label: '08:00', end: '09:00' },
    { label: '09:00', end: '10:00' },
  ],
  traceMode: false
};

console.log('=== Scheduler Test with Capacity Constraints ===\n');
const result = scheduleTimetable(config);

console.log('RESULT SUMMARY:');
console.log(`Total allocations placed: ${result.allocations.length}`);
console.log(`Failed sessions: ${result.failedSessions.length}`);
console.log(`Failed allocations tracked: ${result.failedAllocations.length}`);

console.log('\n=== WARNINGS ===');
if (result.warnings && result.warnings.length > 0) {
  result.warnings.forEach(w => console.log(`• ${w}`));
} else {
  console.log('No warnings');
}

console.log('\n=== FAILED ALLOCATIONS DETAILS ===');
if (result.failedAllocations && result.failedAllocations.length > 0) {
  result.failedAllocations.forEach((failed, idx) => {
    console.log(`\n${idx + 1}. ${failed.moduleCode} - ${failed.groupName}`);
    console.log(`   Module: ${failed.moduleName}`);
    console.log(`   Session Type: ${failed.sessionType}`);
    console.log(`   Required Hours: ${failed.requiredHours}h`);
    console.log(`   Allocated Hours: ${failed.allocatedHours}h`);
    console.log(`   Reason: ${failed.reason}`);
    if (failed.detailedReasons && failed.detailedReasons.length > 0) {
      console.log(`   Detailed Reasons: ${failed.detailedReasons.join(', ')}`);
    }
  });
} else {
  console.log('(all sessions successfully allocated)');
}

console.log('\n=== METRICS ===');
if (result.metrics) {
  console.log(`Conflict-Free: ${result.metrics.conflictFreePercentage}%`);
  console.log(`Lecturer Satisfaction: ${result.metrics.lecturerSatisfaction}%`);
  console.log(`Venue Efficiency: ${result.metrics.venueEfficiency}%`);
  console.log(`Student Convenience: ${result.metrics.studentConvenience}%`);
  console.log(`Overall Score: ${result.metrics.overall}%`);
}
