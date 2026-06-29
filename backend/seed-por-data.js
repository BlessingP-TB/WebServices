import 'dotenv/config'
import mysql from 'mysql2/promise'

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'labconnect',
})

const samplePoRData = [
  {
    email: '220043140@tut4life.ac.za',
    rawText: `PROOF OF REGISTRATION
Student Name: Boitumelo Mokwena
Student Number: 220043140
Campus: Pretoria
Qualification: Diploma in Business Administration
Registration Period: Semester 1, 2026
Institution: Tshwane University of Technology
Modules Registered:
- BAD316D: Business Administration III
- IFA316D: Information Administration III
- MIT316D: Management Information Technology III
Date of Issue: 05 May 2026
Status: Valid`,
  },
]

const conn = await pool.getConnection()

for (const data of samplePoRData) {
  try {
    await conn.query(
      'UPDATE student_profiles sp JOIN users u ON sp.user_id = u.id SET sp.raw_text = ? WHERE u.email = ?',
      [data.rawText, data.email]
    )
    console.log(`✓ Updated PoR for ${data.email}`)
  } catch (err) {
    console.error(`✗ Failed to update ${data.email}:`, err.message)
  }
}

conn.release()
process.exit(0)
