const pool = require('../../config/database');

async function listClients(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.cnpj, c.razao_social, c.nome_fantasia, c.status,
              cc.responsavel_nome, cc.whatsapp, cc.email,
              u.name AS internal_owner
       FROM clients c
       LEFT JOIN client_contacts cc ON cc.client_id = c.id
       LEFT JOIN users u ON u.id = c.internal_owner_user_id
       ORDER BY c.created_at DESC`
    );

    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Erro ao listar clientes:', error);
    return res.status(500).json({ success: false, message: 'Erro ao listar clientes.' });
  }
}

async function createClient(req, res) {
  const connection = await pool.getConnection();
  try {
    const {
      cnpj,
      razao_social,
      nome_fantasia,
      data_abertura,
      natureza_juridica,
      porte,
      situacao_cadastral,
      responsavel_nome,
      responsavel_cpf,
      whatsapp,
      email,
      notes,
    } = req.body;

    if (!cnpj || !razao_social) {
      return res.status(400).json({ success: false, message: 'CNPJ e razão social são obrigatórios.' });
    }

    await connection.beginTransaction();

    const [clientResult] = await connection.query(
      `INSERT INTO clients (
        cnpj, razao_social, nome_fantasia, data_abertura,
        natureza_juridica, porte, situacao_cadastral, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [cnpj, razao_social, nome_fantasia || null, data_abertura || null, natureza_juridica || null, porte || null, situacao_cadastral || null, notes || null]
    );

    await connection.query(
      `INSERT INTO client_contacts (
        client_id, responsavel_nome, responsavel_cpf, whatsapp, email
      ) VALUES (?, ?, ?, ?, ?)`,
      [clientResult.insertId, responsavel_nome || null, responsavel_cpf || null, whatsapp || null, email || null]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Cliente criado com sucesso.',
      clientId: clientResult.insertId,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Erro ao criar cliente:', error);
    return res.status(500).json({ success: false, message: 'Erro ao criar cliente.' });
  } finally {
    connection.release();
  }
}

module.exports = { listClients, createClient };
