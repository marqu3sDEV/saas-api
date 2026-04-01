require('dotenv').config();
const app = require('./app');
const pool = require('./config/database');

const PORT = Number(process.env.PORT || 3000);

app.get('/api/health/db', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({
      success: true,
      database: 'connected',
      result: rows[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      database: 'error',
      message: error.message
    });
  }
});

app.listen(PORT, async () => {
  console.log(`Servidor rodando na porta ${PORT}`);

  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    console.log('MySQL conectado com sucesso:', rows[0]);
  } catch (error) {
    console.error('Erro ao conectar no MySQL:', error.message);
  }
});