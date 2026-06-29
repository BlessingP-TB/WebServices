import 'dotenv/config'
import mysql from 'mysql2/promise'

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'labconnect',
})

const conn = await pool.getConnection()
const [rows] = await conn.query(`
  SELECT u.id, u.email, u.name, sp.raw_text AS rawText
  FROM users u
  JOIN student_profiles sp ON u.id = sp.user_id
  WHERE u.role = 'Student'
  LIMIT 3
`)

rows.forEach(row => {
  console.log('\n=== Student ===')
  console.log('Email:', row.email)
  console.log('Name:', row.name)
  
  if (row.rawText) {
    console.log('\n--- Raw OCR Text (first 1000 chars) ---')
    console.log(row.rawText.substring(0, 1000))
    console.log('...\n')
  } else {
    console.log('(No rawText data)')
  }
})

process.exit(0)
