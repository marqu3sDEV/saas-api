const express = require('express');
const pool = require('../config/database');
const authMiddleware = require('../middlewares/authMiddleware');
const { consultCnpj } = require('../services/cnpjService');

const router = express.Router();

function onlyNumbers(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizeBoolean(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') return 1;
  return 0;
}

function normalizeEmpty(value) {
  if (value === undefined || value === null) return null;
  const str = String(value).trim();
  return str === '' ? null : str;
}

function normalizeDate(value) {
  if (!value) return null;

  const str = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [day, month, year] = str.split('/');
    return `${year}-${month}-${day}`;
  }

  return null;
}

function buildContactPayload(body = {}) {
  const contact = body.contact || {};

  const telefoneOuWhatsapp =
    normalizeEmpty(contact.whatsapp) ||
    normalizeEmpty(body.whatsapp) ||
    normalizeEmpty(body.telefone);

  return {
    responsavel_nome: normalizeEmpty(contact.responsavel_nome) || normalizeEmpty(body.responsavel_nome),
    responsavel_cpf: normalizeEmpty(contact.responsavel_cpf) || normalizeEmpty(body.responsavel_cpf),
    whatsapp: telefoneOuWhatsapp,
    email: normalizeEmpty(contact.email) || normalizeEmpty(body.email)
  };
}

function buildAddressPayload(body = {}) {
  const address = body.address || {};
  const endereco = body.endereco || {};

  return {
    cep: normalizeEmpty(address.cep) || normalizeEmpty(endereco.cep) || normalizeEmpty(body.cep),
    logradouro:
      normalizeEmpty(address.logradouro) ||
      normalizeEmpty(endereco.logradouro) ||
      normalizeEmpty(body.logradouro),
    numero:
      normalizeEmpty(address.numero) ||
      normalizeEmpty(endereco.numero) ||
      normalizeEmpty(body.numero),
    complemento:
      normalizeEmpty(address.complemento) ||
      normalizeEmpty(endereco.complemento) ||
      normalizeEmpty(body.complemento),
    bairro:
      normalizeEmpty(address.bairro) ||
      normalizeEmpty(endereco.bairro) ||
      normalizeEmpty(body.bairro),
    municipio:
      normalizeEmpty(address.municipio) ||
      normalizeEmpty(endereco.municipio) ||
      normalizeEmpty(body.municipio),
    uf:
      normalizeEmpty(address.uf) ||
      normalizeEmpty(endereco.uf) ||
      normalizeEmpty(body.uf)
  };
}

function buildClientPayload(body = {}) {
  return {
    cnpj: normalizeEmpty(body.cnpj),
    razao_social: normalizeEmpty(body.razao_social),
    nome_fantasia: normalizeEmpty(body.nome_fantasia),
    data_abertura: normalizeDate(body.data_abertura),
    natureza_juridica: normalizeEmpty(body.natureza_juridica),
    porte: normalizeEmpty(body.porte),
    situacao_cadastral: normalizeEmpty(body.situacao_cadastral),
    inscricao_municipal: normalizeEmpty(body.inscricao_municipal),
    inscricao_estadual: normalizeEmpty(body.inscricao_estadual),
    status: normalizeEmpty(body.status) || 'active',
    internal_owner_user_id: body.internal_owner_user_id ? Number(body.internal_owner_user_id) : null,
    auto_issue_das: normalizeBoolean(body.auto_issue_das),
    auto_send_whatsapp: normalizeBoolean(body.auto_send_whatsapp),
    notes: normalizeEmpty(body.notes)
  };
}

async function upsertClientContact(connection, clientId, contact) {
  const [existingRows] = await connection.query(
    `SELECT id FROM client_contacts WHERE client_id = ? LIMIT 1`,
    [clientId]
  );

  if (existingRows.length) {
    await connection.query(
      `
      UPDATE client_contacts
      SET
        responsavel_nome = ?,
        responsavel_cpf = ?,
        whatsapp = ?,
        email = ?,
        updated_at = NOW()
      WHERE client_id = ?
      `,
      [
        contact.responsavel_nome,
        contact.responsavel_cpf,
        contact.whatsapp,
        contact.email,
        clientId
      ]
    );
  } else {
    await connection.query(
      `
      INSERT INTO client_contacts (
        client_id,
        responsavel_nome,
        responsavel_cpf,
        whatsapp,
        email
      ) VALUES (?, ?, ?, ?, ?)
      `,
      [
        clientId,
        contact.responsavel_nome,
        contact.responsavel_cpf,
        contact.whatsapp,
        contact.email
      ]
    );
  }
}

async function upsertClientAddress(connection, clientId, address) {
  const [existingRows] = await connection.query(
    `SELECT id FROM client_addresses WHERE client_id = ? LIMIT 1`,
    [clientId]
  );

  if (existingRows.length) {
    await connection.query(
      `
      UPDATE client_addresses
      SET
        cep = ?,
        logradouro = ?,
        numero = ?,
        complemento = ?,
        bairro = ?,
        municipio = ?,
        uf = ?,
        updated_at = NOW()
      WHERE client_id = ?
      `,
      [
        address.cep,
        address.logradouro,
        address.numero,
        address.complemento,
        address.bairro,
        address.municipio,
        address.uf,
        clientId
      ]
    );
  } else {
    await connection.query(
      `
      INSERT INTO client_addresses (
        client_id,
        cep,
        logradouro,
        numero,
        complemento,
        bairro,
        municipio,
        uf
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        clientId,
        address.cep,
        address.logradouro,
        address.numero,
        address.complemento,
        address.bairro,
        address.municipio,
        address.uf
      ]
    );
  }
}

/**
 * GET /api/clients
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { search = '', status, ownerId } = req.query;

    let sql = `
      SELECT
        c.id,
        c.cnpj,
        c.razao_social,
        c.nome_fantasia,
        c.status,
        c.situacao_cadastral,
        c.internal_owner_user_id,
        c.created_at,
        cc.responsavel_nome,
        cc.whatsapp,
        cc.email,
        u.name AS internal_owner_name
      FROM clients c
      LEFT JOIN client_contacts cc ON cc.client_id = c.id
      LEFT JOIN users u ON u.id = c.internal_owner_user_id
      WHERE 1 = 1
    `;

    const params = [];

    if (search) {
      sql += `
        AND (
          c.razao_social LIKE ?
          OR c.nome_fantasia LIKE ?
          OR c.cnpj LIKE ?
        )
      `;
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    if (status) {
      sql += ` AND c.status = ? `;
      params.push(status);
    }

    if (ownerId) {
      sql += ` AND c.internal_owner_user_id = ? `;
      params.push(ownerId);
    }

    sql += ` ORDER BY c.razao_social ASC `;

    const [rows] = await pool.query(sql, params);

    return res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Erro ao listar clientes:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao listar clientes'
    });
  }
});

/**
 * POST /api/clients/consult-cnpj
 */
router.post('/consult-cnpj', authMiddleware, async (req, res) => {
  try {
    const { cnpj } = req.body;

    if (!cnpj) {
      return res.status(400).json({
        success: false,
        message: 'CNPJ é obrigatório'
      });
    }

    const result = await consultCnpj(cnpj);

    return res.json(result);
  } catch (error) {
    console.error('Erro ao consultar CNPJ:', error);

    return res.status(400).json({
      success: false,
      message: error.message || 'Erro ao consultar CNPJ'
    });
  }
});

/**
 * GET /api/clients/:id/history
 */
router.get('/:id/history', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `
      SELECT
        id,
        module,
        action,
        result,
        description,
        created_at
      FROM activity_logs
      WHERE client_id = ?
      ORDER BY created_at DESC
      `,
      [id]
    );

    return res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Erro ao buscar histórico do cliente:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar histórico do cliente'
    });
  }
});

/**
 * GET /api/clients/:id
 */
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `
      SELECT
        c.*,
        cc.responsavel_nome,
        cc.responsavel_cpf,
        cc.whatsapp,
        cc.email,
        ca.cep,
        ca.logradouro,
        ca.numero,
        ca.complemento,
        ca.bairro,
        ca.municipio,
        ca.uf
      FROM clients c
      LEFT JOIN client_contacts cc ON cc.client_id = c.id
      LEFT JOIN client_addresses ca ON ca.client_id = c.id
      WHERE c.id = ?
      LIMIT 1
      `,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    return res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Erro ao buscar cliente:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar cliente'
    });
  }
});

/**
 * POST /api/clients
 */
router.post('/', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const client = buildClientPayload(req.body);
    const contact = buildContactPayload(req.body);
    const address = buildAddressPayload(req.body);

    if (!client.cnpj || !client.razao_social) {
      return res.status(400).json({
        success: false,
        message: 'CNPJ e razão social são obrigatórios'
      });
    }

    await connection.beginTransaction();

    const [existing] = await connection.query(
      `SELECT id FROM clients WHERE cnpj = ? LIMIT 1`,
      [client.cnpj]
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: 'CNPJ já cadastrado'
      });
    }

    const [clientResult] = await connection.query(
      `
      INSERT INTO clients (
        cnpj,
        razao_social,
        nome_fantasia,
        data_abertura,
        natureza_juridica,
        porte,
        situacao_cadastral,
        inscricao_municipal,
        inscricao_estadual,
        status,
        internal_owner_user_id,
        auto_issue_das,
        auto_send_whatsapp,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        client.cnpj,
        client.razao_social,
        client.nome_fantasia,
        client.data_abertura,
        client.natureza_juridica,
        client.porte,
        client.situacao_cadastral,
        client.inscricao_municipal,
        client.inscricao_estadual,
        client.status,
        client.internal_owner_user_id,
        client.auto_issue_das,
        client.auto_send_whatsapp,
        client.notes
      ]
    );

    const clientId = clientResult.insertId;

    await upsertClientContact(connection, clientId, contact);
    await upsertClientAddress(connection, clientId, address);

    await connection.query(
      `
      INSERT INTO activity_logs (
        user_id,
        client_id,
        module,
        action,
        result,
        description
      ) VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        req.user.id,
        clientId,
        'clients',
        'create',
        'success',
        'Cliente criado com sucesso'
      ]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Cliente criado com sucesso',
      data: {
        id: clientId
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Erro ao criar cliente:', error);

    return res.status(500).json({
      success: false,
      message: 'Erro ao criar cliente'
    });
  } finally {
    connection.release();
  }
});

/**
 * PUT /api/clients/:id
 */
router.put('/:id', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const { id } = req.params;

    const client = buildClientPayload(req.body);
    const contact = buildContactPayload(req.body);
    const address = buildAddressPayload(req.body);

    const [existingClient] = await connection.query(
      `SELECT id FROM clients WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!existingClient.length) {
      return res.status(404).json({
        success: false,
        message: 'Cliente não encontrado'
      });
    }

    if (!client.cnpj || !client.razao_social) {
      return res.status(400).json({
        success: false,
        message: 'CNPJ e razão social são obrigatórios'
      });
    }

    const [conflictRows] = await connection.query(
      `SELECT id FROM clients WHERE cnpj = ? AND id <> ? LIMIT 1`,
      [client.cnpj, id]
    );

    if (conflictRows.length) {
      return res.status(409).json({
        success: false,
        message: 'Já existe outro cliente com esse CNPJ'
      });
    }

    await connection.beginTransaction();

    await connection.query(
      `
      UPDATE clients
      SET
        cnpj = ?,
        razao_social = ?,
        nome_fantasia = ?,
        data_abertura = ?,
        natureza_juridica = ?,
        porte = ?,
        situacao_cadastral = ?,
        inscricao_municipal = ?,
        inscricao_estadual = ?,
        status = ?,
        internal_owner_user_id = ?,
        auto_issue_das = ?,
        auto_send_whatsapp = ?,
        notes = ?,
        updated_at = NOW()
      WHERE id = ?
      `,
      [
        client.cnpj,
        client.razao_social,
        client.nome_fantasia,
        client.data_abertura,
        client.natureza_juridica,
        client.porte,
        client.situacao_cadastral,
        client.inscricao_municipal,
        client.inscricao_estadual,
        client.status,
        client.internal_owner_user_id,
        client.auto_issue_das,
        client.auto_send_whatsapp,
        client.notes,
        id
      ]
    );

    await upsertClientContact(connection, id, contact);
    await upsertClientAddress(connection, id, address);

    await connection.query(
      `
      INSERT INTO activity_logs (
        user_id,
        client_id,
        module,
        action,
        result,
        description
      ) VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        req.user.id,
        id,
        'clients',
        'update',
        'success',
        'Cliente atualizado com sucesso'
      ]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: 'Cliente atualizado com sucesso'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Erro ao atualizar cliente:', error);

    return res.status(500).json({
      success: false,
      message: 'Erro ao atualizar cliente'
    });
  } finally {
    connection.release();
  }
});

module.exports = router;