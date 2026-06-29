# Timetable Generation Logic

This repository generates timetables with the scheduler in `frontend/src/lib/universityScheduler.js`.

## Inputs

- Courses/modules
- Groups and group sizes
- Lecturers
- Venues and venue capacities/types
- Existing allocations
- Selected faculty, year of study, and semester
- Weekly hours per module
- Available days and time slots

## Output

- A list of allocations with:
  - course/module details
  - group(s)
  - lecturer
  - venue
  - date and time
  - duration in hours
- Warnings for sessions that could not be placed cleanly
- Metrics about timetable quality

## Generation Flow

1. **Load and validate data**
   - Ensure courses, venues, lecturers, and groups exist.
   - Reject invalid weekly hours, missing IDs, or malformed records.

2. **Build schedulable sessions**
   - Split weekly hours into realistic blocks.
   - Preferred block pattern is:
     - `1 -> [1]`
     - `2 -> [2]`
     - `3 -> [2,1]`
     - `4 -> [2,2]`
     - `5 -> [2,2,1]`
     - `6 -> [2,2,2]`
   - Create one session per group per block.

3. **Precompute venue eligibility**
   - Classify venues as lecture hall, classroom, lab, etc.
   - Filter out venues that cannot satisfy the session type or equipment needs.

4. **Sort sessions by difficulty**
   - Practical sessions first.
   - Larger groups first.
   - Sessions with fewer venue choices first.
   - Longer blocks before shorter blocks.

5. **Generate candidate placements**
   - For each session, scan every day, slot, and eligible venue.
   - Build candidate placements with a time window and venue.

6. **Check hard constraints**
   - Reject only real conflicts:
     - lecturer clash
     - venue clash
     - group clash
     - venue capacity exceeded
     - invalid venue type / equipment mismatch
   - Shared/concurrent theory sessions are allowed when the module, lecturer, time, and venue match and the capacity supports the combined group size.

7. **Score candidates**
   - Prefer lecturer availability and preferences.
   - Prefer better venue fit.
   - Prefer placements that reduce gaps and improve balance.
   - Prefer placements that improve venue usage.

8. **Allocate best candidate**
   - Pick the highest-scoring valid placement.
   - Update occupancy maps for lecturer, venue, and group.
   - Update weekly-hour accounting per course-group.

9. **Retry / recovery**
   - If a session cannot be placed immediately:
     - try another venue
     - try another day
     - try another time slot
     - try relaxed soft-constraint placement
     - try recovery by moving lower-priority allocations

10. **Final validation**
    - Verify all hard conflicts are absent.
    - Verify every group received the required weekly hours.
    - Record unresolved sessions in `failedSessions` instead of crashing.

## Trace Mode

When trace mode is enabled, the scheduler logs:

- every candidate attempt
- every rejection reason
- every accepted placement
- every merge of shared sessions
- every recovery attempt
- remaining weekly hours after allocation

## Why the UI can show an empty timetable

The UI only renders allocations that match the active faculty/year/semester filters and the current week dates. For an allocation to appear in the timetable grid, it must also use the fields the UI expects, especially:

- `generatedBy: "auto"`
- `date` matching the current week date format (`YYYY-MM-DD`)
- valid `courseId`, `groupId`/`groupIds`, `venueId`, `startTime`, and `endTime`
