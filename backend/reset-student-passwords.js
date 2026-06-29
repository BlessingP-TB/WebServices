import 'dotenv/config'
import mysql from 'mysql2/promise'
import crypto from 'crypto'

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'labconnect',
})

const hashPassword = (pwd) => crypto.createHash('sha256').update(pwd).digest('hex')

const conn = await pool.getConnection()

// Reset student passwords to 'demo'
const students = [
  '220043140@tut4life.ac.za',
  '222883571@tut4life.ac.za',
]

for (const email of students) {
  try {
    await conn.query(
      'UPDATE users SET password = ? WHERE email = ?',
      ['demo', email]
    )
    console.log(`✓ Reset password for ${email} to 'demo'`)
  } catch (err) {
    console.error(`✗ Failed for ${email}:`, err.message)
  }
}

conn.release()
process.exit(0)
