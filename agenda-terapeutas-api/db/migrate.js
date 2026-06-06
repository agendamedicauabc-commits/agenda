require('dotenv').config();
const { pool } = require('./client');
const fs = require('fs');
const path = require('path');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  try {
    await pool.query(sql);
    console.log('✓ Schema aplicado correctamente');
  } catch (err) {
    console.error('✗ Error aplicando schema:', err.message);
  } finally {
    await pool.end();
  }
}

migrate();