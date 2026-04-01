const pool = require('../config/database');

function onlyNumbers(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizeDate(value) {
  if (!value) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    const [day, month, year] = value.split('/');
    return `${year}-${month}-${day}`;
  }

  return null;
}

async function checkIfClientAlreadyExists(cnpj) {
  const cleanedCnpj = onlyNumbers(cnpj);

  const [rows] = await pool.query(
    `
    SELECT id, cnpj, razao_social
    FROM clients
    WHERE REPLACE(REPLACE(REPLACE(cnpj, '.', ''), '/', ''), '-', '') = ?
    LIMIT 1
    `,
    [cleanedCnpj]
  );

  return rows.length ? rows[0] : null;
}

async function fetchCnpjFromProvider(cnpj) {
  const cleanedCnpj = onlyNumbers(cnpj);

  if (!cleanedCnpj || cleanedCnpj.length !== 14) {
    throw new Error('CNPJ inválido. Informe 14 dígitos.');
  }

  const url = `https://brasilapi.com.br/api/cnpj/v1/${cleanedCnpj}`;

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'RM-Gestao-MEI/1.0'
      }
    });
  } catch (error) {
    console.error('Erro de rede ao consultar BrasilAPI:', error);
    throw new Error('Falha de conexão com o provedor de CNPJ');
  }

  const rawText = await response.text();

  let apiData;
  try {
    apiData = rawText ? JSON.parse(rawText) : {};
  } catch (error) {
    console.error('Resposta não JSON da BrasilAPI:', rawText);
    throw new Error('Resposta inválida da API de CNPJ');
  }

  if (!response.ok) {
    console.error('Erro BrasilAPI:', {
      status: response.status,
      body: apiData
    });

    if (response.status === 404) {
      throw new Error('CNPJ não encontrado');
    }

    if (response.status === 429) {
      throw new Error('Limite de consultas temporariamente atingido. Tente novamente em instantes.');
    }

    throw new Error(
      apiData?.message ||
      apiData?.name ||
      apiData?.type ||
      `Erro ao consultar API de CNPJ (status ${response.status})`
    );
  }

  return {
    cnpj: onlyNumbers(apiData.cnpj || cleanedCnpj),
    razao_social: apiData.razao_social || '',
    nome_fantasia: apiData.nome_fantasia || '',
    data_abertura: normalizeDate(apiData.data_inicio_atividade),
    natureza_juridica: apiData.natureza_juridica || '',
    porte: apiData.porte || '',
    situacao_cadastral: apiData.descricao_situacao_cadastral || '',
    endereco: {
      cep: apiData.cep || '',
      logradouro: apiData.logradouro || '',
      numero: apiData.numero || '',
      complemento: apiData.complemento || '',
      bairro: apiData.bairro || '',
      municipio: apiData.municipio || '',
      uf: apiData.uf || ''
    },
    contato: {
      email: apiData.email || '',
      telefone: apiData.ddd_telefone_1 || apiData.ddd_telefone_2 || ''
    }
  };
}

async function consultCnpj(cnpj) {
  const cleanedCnpj = onlyNumbers(cnpj);

  if (!cleanedCnpj || cleanedCnpj.length !== 14) {
    throw new Error('CNPJ inválido. Informe 14 dígitos.');
  }

  const existingClient = await checkIfClientAlreadyExists(cleanedCnpj);
  const providerData = await fetchCnpjFromProvider(cleanedCnpj);

  return {
    success: true,
    alreadyExists: !!existingClient,
    existingClient: existingClient
      ? {
          id: existingClient.id,
          cnpj: existingClient.cnpj,
          razao_social: existingClient.razao_social
        }
      : null,
    message: 'CNPJ consultado com sucesso',
    data: {
      cnpj: providerData.cnpj,
      razao_social: providerData.razao_social,
      nome_fantasia: providerData.nome_fantasia,
      data_abertura: providerData.data_abertura,
      natureza_juridica: providerData.natureza_juridica,
      porte: providerData.porte,
      situacao_cadastral: providerData.situacao_cadastral,
      email: providerData.contato.email,
      telefone: providerData.contato.telefone,
      endereco: {
        cep: providerData.endereco.cep,
        logradouro: providerData.endereco.logradouro,
        numero: providerData.endereco.numero,
        complemento: providerData.endereco.complemento,
        bairro: providerData.endereco.bairro,
        municipio: providerData.endereco.municipio,
        uf: providerData.endereco.uf
      }
    }
  };
}

module.exports = {
  consultCnpj
};