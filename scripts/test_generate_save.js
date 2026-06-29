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
    console.log('Generate result:', typeof genJson.result === 'object' ? `allocations=${(genJson.result.allocations||[]).length}` : Object.keys(genJson))

    const allocations = (genJson.result && Array.isArray(genJson.result.allocations)) ? genJson.result.allocations.slice(0, 5) : []
    if (allocations.length === 0) {
      console.log('No allocations generated to save (skipping save)')
      process.exit(0)
    }

    console.log(`Saving ${allocations.length} allocations via save-timetable...`)
    const saveRes = await fetch(`${base}/api/admin/save-timetable`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allocations, actorId: 'u2' }) })
    const saveJson = await saveRes.json()
    if (!saveRes.ok) {
      console.error('Save failed', saveJson)
      process.exit(1)
    }
    console.log('Save result:', saveJson)
  } catch (err) {
    console.error(err)
    process.exit(1)
  }
})()
