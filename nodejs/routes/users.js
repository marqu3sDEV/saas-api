const express = require('express');
const pool = require('../config/database');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.status,
        u.avatar_url,
        u.last_login_at,
        r.name AS role
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      ORDER BY u.name ASC
    `);

    return res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao listar usuários'
    });
  }
});

module.exports = router;