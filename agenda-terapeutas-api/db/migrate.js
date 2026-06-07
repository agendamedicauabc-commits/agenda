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
  }

  try {
    await pool.query(`ALTER TABLE terapeutas ADD COLUMN IF NOT EXISTS email TEXT;`);
    console.log('✓ Columna email aplicada en terapeutas si no existía');
  } catch (err) {
    console.error('✗ Error aplicando migración adicional:', err.message);
  } finally {
    await pool.end();
  }
}

migrate();