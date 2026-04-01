const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const clientRoutes = require('../modules/clients/clients.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const pool = require('../config/database');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'API online.' });
});

router.get('/health/db', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({ success: true, database: 'connected', result: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, database: 'error', message: error.message });
  }
});

router.use('/auth', authRoutes);
router.use('/clients', clientRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
