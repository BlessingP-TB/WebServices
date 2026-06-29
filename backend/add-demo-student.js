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

// Add a new student with complete PoR data
const newStudent = {
  email: '224220367@tut4life.ac.za',
  name: 'Angel Bophelo',
  password: 'demo',
}

const studentPoRData = `PROOF OF REGISTRATION
Student Name: Angel Bophelo
Student Number: 224220367
Campus: Emalahleni
Qualification: Bachelor of Technology in Information Technology
Registration Period: Semester 1, 2026
Institution: Tshwane University of Technology
Status: Active`

try {
  // Check if student already exists
  const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [newStudent.email])
  
  if (existing.length === 0) {
    // Create new user
    const userId = 'u_' + Math.random().toString(36).substr(2, 9)
    await conn.query(
      'INSERT INTO users (id, name, email, role, password, is_verified) VALUES (?, ?, ?, ?, ?, 1)',
      [userId, newStudent.name, newStudent.email, 'Student', newStudent.password]
    )
    console.log(`✓ Created new student: ${newStudent.name}`)
    
    // Create student profile with PoR data
    await conn.query(
      'INSERT INTO student_profiles (user_id, raw_text, verified) VALUES (?, ?, 1)',
      [userId, studentPoRData]
    )
    console.log(`✓ Added PoR data for ${newStudent.email}`)
  } else {
    // Update existing student
    const [user] = await conn.query('SELECT id FROM users WHERE email = ?', [newStudent.email])
    const userId = user[0].id
    
    await conn.query(
      'UPDATE users SET password = ?, is_verified = 1 WHERE id = ?',
      [newStudent.password, userId]
    )
    
    // Update or insert profile
    await conn.query(
      'INSERT INTO student_profiles (user_id, raw_text, verified) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE raw_text = ?, verified = 1',
      [userId, studentPoRData, studentPoRData]
    )
    console.log(`✓ Updated student: ${newStudent.name}`)
  }
} catch (err) {
  console.error(`✗ Error:`, err.message)
}

conn.release()
process.exit(0)
