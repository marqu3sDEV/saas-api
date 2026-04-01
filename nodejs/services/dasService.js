const pool = require('../config/database');

function getCurrentCompetencia() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getDefaultDueDate(competencia) {
  const [year, month] = competencia.split('-');
  return `${year}-${month}-20`;
}

/**
 * ADAPTADOR TEMPORÁRIO
 * Aqui ficará a integração real com o mecanismo de emissão do DAS.
 * Por enquanto, ele simula emissão bem-sucedida para testar o fluxo.
 */
async function emitDasWithProvider({ client, competencia }) {
  return {
    status: 'emitida',
    pdf_url: null,
    payment_link: `https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao?cnpj=${client.cnpj}`,
    issue_date: new Date(),
    due_date: getDefaultDueDate(competencia),
    message: 'DAS gerada com sucesso'
  };
}

async function createDasIssue({ clientId, competencia, createdByUserId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [clientRows] = await connection.query(
      `SELECT id, cnpj, razao_social, status FROM clients WHERE id = ? LIMIT 1`,
      [clientId]
    );

    if (!clientRows.length) {
      throw new Error('Cliente não encontrado');
    }

    const client = clientRows[0];

    const [existingRows] = await connection.query(
      `SELECT id, status FROM das_issues WHERE client_id = ? AND competencia = ? LIMIT 1`,
      [clientId, competencia]
    );

    if (existingRows.length) {
      throw new Error('Já existe emissão para essa competência');
    }

    const [insertResult] = await connection.query(
      `
      INSERT INTO das_issues (
        client_id,
        competencia,
        status,
        due_date,
        message
      ) VALUES (?, ?, ?, ?, ?)
      `,
      [
        clientId,
        competencia,
        'emitindo',
        getDefaultDueDate(competencia),
        'Processando emissão'
      ]
    );

    const dasIssueId = insertResult.insertId;

    await connection.query(
      `
      INSERT INTO das_issue_logs (
        das_issue_id,
        status,
        detail
      ) VALUES (?, ?, ?)
      `,
      [dasIssueId, 'emitindo', 'Início do processamento da emissão']
    );

    const providerResult = await emitDasWithProvider({
      client,
      competencia
    });

    await connection.query(
      `
      UPDATE das_issues
      SET
        status = ?,
        pdf_url = ?,
        payment_link = ?,
        issue_date = ?,
        due_date = ?,
        message = ?,
        updated_at = NOW()
      WHERE id = ?
      `,
      [
        providerResult.status,
        providerResult.pdf_url,
        providerResult.payment_link,
        providerResult.issue_date,
        providerResult.due_date,
        providerResult.message,
        dasIssueId
      ]
    );

    await connection.query(
      `
      INSERT INTO das_issue_logs (
        das_issue_id,
        status,
        detail
      ) VALUES (?, ?, ?)
      `,
      [dasIssueId, providerResult.status, providerResult.message]
    );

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
        createdByUserId,
        clientId,
        'das',
        'issue',
        'success',
        `DAS emitida para competência ${competencia}`
      ]
    );

    await connection.commit();

    return {
      id: dasIssueId,
      client_id: clientId,
      competencia,
      status: providerResult.status,
      pdf_url: providerResult.pdf_url,
      payment_link: providerResult.payment_link,
      issue_date: providerResult.issue_date,
      due_date: providerResult.due_date,
      message: providerResult.message
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function listDasIssues(filters = {}) {
  const { clientId, status, competencia } = filters;

  let sql = `
    SELECT
      d.id,
      d.client_id,
      d.competencia,
      d.status,
      d.pdf_url,
      d.payment_link,
      d.issue_date,
      d.due_date,
      d.message,
      d.created_at,
      d.updated_at,
      c.razao_social,
      c.cnpj
    FROM das_issues d
    INNER JOIN clients c ON c.id = d.client_id
    WHERE 1 = 1
  `;

  const params = [];

  if (clientId) {
    sql += ` AND d.client_id = ? `;
    params.push(clientId);
  }

  if (status) {
    sql += ` AND d.status = ? `;
    params.push(status);
  }

  if (competencia) {
    sql += ` AND d.competencia = ? `;
    params.push(competencia);
  }

  sql += ` ORDER BY d.created_at DESC `;

  const [rows] = await pool.query(sql, params);
  return rows;
}

async function getDasIssueById(id) {
  const [rows] = await pool.query(
    `
    SELECT
      d.*,
      c.razao_social,
      c.cnpj
    FROM das_issues d
    INNER JOIN clients c ON c.id = d.client_id
    WHERE d.id = ?
    LIMIT 1
    `,
    [id]
  );

  return rows.length ? rows[0] : null;
}

async function reprocessDasIssue({ id, userId }) {
  const [rows] = await pool.query(
    `SELECT client_id, competencia FROM das_issues WHERE id = ? LIMIT 1`,
    [id]
  );

  if (!rows.length) {
    throw new Error('Emissão não encontrada');
  }

  const { client_id, competencia } = rows[0];

  await pool.query(
    `DELETE FROM das_issue_logs WHERE das_issue_id = ?`,
    [id]
  );

  await pool.query(
    `DELETE FROM das_issues WHERE id = ?`,
    [id]
  );

  return createDasIssue({
    clientId: client_id,
    competencia,
    createdByUserId: userId
  });
}

module.exports = {
  getCurrentCompetencia,
  createDasIssue,
  listDasIssues,
  getDasIssueById,
  reprocessDasIssue
};