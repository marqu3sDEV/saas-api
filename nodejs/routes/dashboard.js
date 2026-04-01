const express = require('express');
const pool = require('../config/database');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/summary', authMiddleware, async (req, res) => {
  try {
    const [[clientsActive]] = await pool.query(
      `SELECT COUNT(*) AS total FROM clients WHERE status = 'active'`
    );

    const [[clientsInactive]] = await pool.query(
      `SELECT COUNT(*) AS total FROM clients WHERE status = 'inactive'`
    );

    const [[dasEmitidasMes]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM das_issues
       WHERE status = 'emitida'
       AND DATE_FORMAT(created_at, '%Y-%m') = DATE_FORMAT(NOW(), '%Y-%m')`
    );

    const [[dasPendentes]] = await pool.query(
      `SELECT COUNT(*) AS total FROM das_issues WHERE status = 'pendente'`
    );

    const [[dasAtrasadas]] = await pool.query(
      `SELECT COUNT(*) AS total FROM das_issues WHERE status = 'atrasada'`
    );

    const [[clientesRisco]] = await pool.query(
      `SELECT COUNT(*) AS total FROM fiscal_reports WHERE risk_level = 'risco'`
    );

    const [[clientesRevisaoManual]] = await pool.query(
      `SELECT COUNT(*) AS total FROM fiscal_reports WHERE risk_level = 'revisao_manual'`
    );

    return res.json({
      success: true,
      data: {
        clients_active: clientsActive.total || 0,
        clients_inactive: clientsInactive.total || 0,
        das_emitidas_mes: dasEmitidasMes.total || 0,
        das_pendentes: dasPendentes.total || 0,
        das_atrasadas: dasAtrasadas.total || 0,
        clientes_risco: clientesRisco.total || 0,
        clientes_revisao_manual: clientesRevisaoManual.total || 0
      }
    });
  } catch (error) {
    console.error('Erro ao carregar resumo do dashboard:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao carregar resumo do dashboard'
    });
  }
});

module.exports = router;