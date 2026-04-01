# RM Assessoria | Gestão MEI API

Backend inicial em Node.js + Express + MySQL para integrar com o frontend criado no Horizons.

## Rotas prontas
- `GET /` → status da API
- `GET /api/health` → status da API
- `GET /api/health/db` → teste de conexão com MySQL
- `POST /api/auth/login` → login com JWT
- `GET /api/clients` → listar clientes (protegido)
- `POST /api/clients` → criar cliente (protegido)
- `GET /api/dashboard/summary` → resumo do dashboard (protegido)

## Como subir
1. Faça upload dos arquivos no hosting Node.js da Hostinger.
2. Renomeie `.env.example` para `.env`.
3. Preencha a senha do banco e um `JWT_SECRET` forte.
4. Instale dependências: `npm install`
5. Inicie o app: `npm start`

## Login inicial
Use o usuário admin já criado no banco.

## Observações
- Troque a senha do banco se ela já foi exposta.
- Ajuste `CORS_ORIGIN` com o domínio do frontend Horizons.
- Próximo passo: adicionar `consult-cnpj`, `fiscal`, `das`, `whatsapp` e `reports`.
