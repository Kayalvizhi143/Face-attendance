import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'face_attendance',
  password: 'postgres',  // <-- same as your pgAdmin password
  port: 5432,
});

(async () => {
  try {
    const res = await pool.query('SELECT * FROM admins');
    console.log('✅ Admins in database:', res.rows);
  } catch (err) {
    console.error('❌ Database test failed:', err);
  } finally {
    await pool.end();
  }
})();
