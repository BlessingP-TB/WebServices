import 'dotenv/config'
import mysql from 'mysql2/promise'

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'labconnect',
})

const conn = await pool.getConnection()
const [rows] = await conn.query('SELECT id, name, email, password FROM users LIMIT 5')

console.log('Users in database:')
rows.forEach(row => {
  console.log(`- ${row.email}: password="${row.password}"`)
})

conn.release()
process.exit(0)
