(async () => {
  try {
    const base = 'http://localhost:3001'
    console.log('Calling generate-timetable...')
    const genRes = await fetch(`${base}/api/admin/generate-timetable`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
    const genJson = await genRes.json()
    if (!genRes.ok) {
      console.error('Generate failed', genJson)
      process.exit(1)
    }
    const allocations = genJson.result?.allocations || []
    console.log(`Generated ${allocations.length} allocations`)

    if (allocations.length === 0) {
      console.log('No allocations generated; exiting')
      process.exit(0)
    }

    console.log('Saving all allocations in batches...')
    const batchSize = 20
    let totalSaved = 0
    for (let i = 0; i < allocations.length; i += batchSize) {
      const batch = allocations.slice(i, i + batchSize)
      console.log(`Saving batch ${i / batchSize + 1} (${batch.length} allocations)`)
      const saveRes = await fetch(`${base}/api/admin/save-timetable`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allocations: batch, actorId: 'u2' }) })
      const saveJson = await saveRes.json()
      if (!saveRes.ok) {
        console.error('Save failed on batch', i / batchSize + 1, saveJson)
        process.exit(1)
      }
      totalSaved += (saveJson.createdCount || 0)
    }
    console.log(`Saved total ${totalSaved} allocations`)

    // Derive module codes from allocations
    const moduleCodes = [...new Set((allocations.map(a => a.courseCode || a.courseId || '').filter(Boolean)))]
    console.log('Publishing timetable notifications for modules:', moduleCodes.slice(0,10))

    // Prefer publishing by module codes (small payload) to let server query allocations
    console.log('Publishing via module codes endpoint...')
    let publishRes = await fetch(`${base}/api/admin/publish-timetable`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ moduleCodes, yearSuffixes: [], semesterType: '' }) })
    let publishJson = null
    try { publishJson = await publishRes.json() } catch (err) { publishJson = null }
    if (!publishRes.ok) {
      console.warn('Publish by moduleCodes failed, attempting allocations-based publish as fallback')
      // Fallback: send smaller chunks of sessions to allocations-based endpoint
      const batchSize = 30
      let publishedTotal = 0
      for (let i = 0; i < allocations.length; i += batchSize) {
        const batch = allocations.slice(i, i + batchSize)
        const res = await fetch(`${base}/api/admin/publish-timetable-allocations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ moduleCodes: [], sessions: batch }) })
        const j = await (async () => { try { return await res.json() } catch (e) { return null } })()
        if (!res.ok) { console.error('Fallback publish batch failed', j); process.exit(1) }
        publishedTotal += (j.publishedCount || 0)
      }
      console.log(`Fallback publish succeeded, publishedCount=${publishedTotal}`)
    } else {
      console.log('Publish result:', publishJson)
    }
  } catch (err) {
    console.error(err)
    process.exit(1)
  }
})()
