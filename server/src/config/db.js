import mysql from 'mysql2/promise'
import dotenv from 'dotenv'

dotenv.config()

// timezone 'Z': dates are saved and read as UTC, so times stay correct everywhere.
// decimalNumbers: latitude/longitude come back as numbers, not text.
export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bdrs',
  waitForConnections: true,
  connectionLimit: 10,
  timezone: 'Z',
  decimalNumbers: true,
})