const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { loadEnv } = require('./env');

loadEnv();

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'delta',
  multipleStatements: true,
};

async function migrate() {
  const migrationPath = path.join(__dirname, '..', 'db', 'migrations', '20260520_add_search_tables.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  const connection = await mysql.createConnection(DB_CONFIG);

  try {
    await connection.query(sql);
    console.log(`Migration applied to database "${DB_CONFIG.database}".`);
  } finally {
    await connection.end();
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
