const pool = require('../../config/database');

async function getSummary(req, res) {
  try {
    const [[clientsCount]] = await pool.query(
      `SELECT COUNT(*) AS total FROM clients WHERE status = 'active'`
    );

    const [[dasPending]] = await pool.query(
      `SELECT COUNT(*) AS total FROM das_issues WHERE status IN ('aguardando', 'pendente', 'atrasada')`
    );

    const [[radarRisk]] = await pool.query(
      `SELECT COUNT(*) AS total FROM fiscal_reports WHERE risk_level IN ('atencao', 'risco', 'revisao_manual')`
    );

    const [[teamCount]] = await pool.query(
      `SELECT COUNT(*) AS total FROM users WHERE status = 'active'`
    );

    return res.json({
      success: true,
      data: {
        activeClients: clientsCount.total,
        pendingDas: dasPending.total,
        riskFiscalClients: radarRisk.total,
        activeUsers: teamCount.total,
      },
    });
  } catch (error) {
    console.error('Erro ao buscar resumo do dashboard:', error);
    return res.status(500).json({ success: false, message: 'Erro ao buscar resumo do dashboard.' });
  }
}

module.exports = { getSummary };
