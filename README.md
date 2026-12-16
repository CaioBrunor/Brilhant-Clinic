# Brilhant Clinic

Site institucional e agendamento de consultas da Brilhant Clinic, clínica de odontologia e
harmonização facial em Campina Grande, PB.

As regras do projeto estão em [.claude/CLAUDE.md](.claude/CLAUDE.md). A documentação fica em
[docs/](docs/).

## Situação atual

| Parte                                   | Situação                                        |
| --------------------------------------- | ----------------------------------------------- |
| Design system e landing page            | Pronto; imagens do comparador e dos procedimentos ainda são ilustrativas |
| Manifesto e ícones da PWA               | Pronto                                          |
| Service worker e uso offline da PWA     | Pronto; falta testar a instalação em celulares Android e iOS |
| Backend, banco de dados e autenticação  | Pronto: cadastro, login, sessão e perfil (API e telas), revisados |
| Agendamento online e área do paciente   | Pronto: agendar, minha agenda, histórico, perfil e a clínica; preços ainda não informados |
| Painel administrativo                   | A fazer (depende de decisões da clínica)        |
| Integração com WhatsApp                 | A fazer (depende de decisões da clínica)        |

As decisões pendentes estão listadas em [docs/requisitos.md](docs/requisitos.md).

## Como rodar

Requisitos: Node.js 22.22 ou mais recente e npm. O backend também precisa do MariaDB do XAMPP
ligado (desenvolvimento local).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

O site abre em `http://localhost:5173`.

| Comando              | O que faz                                              |
| -------------------- | ------------------------------------------------------ |
| `npm run dev`        | Servidor de desenvolvimento                            |
| `npm run build`      | Gera a versão de produção em `frontend/dist`           |
| `npm run preview`    | Serve localmente a versão gerada pelo build            |
| `npm run lint`       | Verifica o código com o oxlint                         |
| `npm test`           | Roda todos os testes uma vez                           |
| `npm run test:watch` | Roda os testes a cada alteração                        |

Para rodar um único arquivo de teste:

```bash
npx vitest run src/utils/contact.test.js
```

### Backend

Preparação, uma única vez:

1. Copie `backend/.env.example` para `backend/.env` e preencha as variáveis. Os nomes e o
   significado de cada uma estão em [docs/arquitetura.md](docs/arquitetura.md), na seção
   "Backend". O `.env` nunca vai para o Git.

   Desde 2026-12-07 duas variáveis novas são **obrigatórias em todo ambiente** (sem elas a API,
   o `admin:create-owner` e o `admin:reset-access` não iniciam, inclusive com um `.env` antigo):
   `ANAMNESIS_KEY` (a chave que cifra as fichas de anamnese, que são dado de saúde) e
   `ANAMNESIS_KEY_ID` (o nome da chave, como `k1`). Para o desenvolvimento, gere a chave e cole no
   `backend/.env`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

   ```text
   ANAMNESIS_KEY="<o valor gerado>"
   ANAMNESIS_KEY_ID="k1"
   ```

   A chave tem de ser diferente da `AUTH_HMAC_KEY` e da `ADMIN_TOTP_KEY`. **A chave de produção é
   outra**, gerada só para a produção: em produção a API recusa o placeholder do `.env.example`, a
   chave dos testes e chaves de baixa entropia. Guarde uma cópia dela **separada da cópia de
   segurança do banco**: sem a chave nenhuma ficha é legível, e quem tiver a chave e o banco juntos
   lê as fichas. A troca de chave está explicada no `.env.example` (`admin:anamnesis-rekey`).
2. Com um usuário administrador do MariaDB, execute `backend/prisma/setup-dev-db.sql`, trocando
   `__SENHA__` pela senha usada no `DATABASE_URL`. O script cria os bancos de desenvolvimento,
   de testes e de sombra, e o usuário da aplicação.
3. Aplique as migrations nos bancos de desenvolvimento e de testes:

```bash
cd backend
npm install
npm run db:deploy
PRISMA_DB=test npm run db:deploy
```

4. Cadastre na agenda a profissional, os procedimentos e o horário de atendimento (pode rodar
   de novo sem duplicar nada, e não sobrescreve o que a clínica ajustar):

```bash
npm run db:seed
```

Para rodar:

```bash
cd backend
npm run dev
```

A API responde em `http://localhost:3000/api` (por exemplo, `/api/health`). Para usar o
cadastro e o login pelo site, deixe o backend e o frontend rodando ao mesmo tempo: o Vite
encaminha `/api` para a porta 3000.

| Comando              | O que faz                                                  |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | API com recarga automática                                 |
| `npm start`          | API sem recarga                                            |
| `npm test`           | Roda os testes, sempre no banco de testes (`*_test`)       |
| `npm run lint`       | Verifica o código com o oxlint                             |
| `npm run db:migrate` | Cria e aplica uma migration nova (desenvolvimento)         |
| `npm run db:deploy`  | Aplica as migrations existentes                            |
| `npm run db:status`  | Mostra quais migrations já foram aplicadas                 |
| `npm run db:seed`    | Cadastra profissional, procedimentos e horário da agenda   |

## Estrutura

```text
Brilhant-clinic/
├── frontend/         Aplicação React (Vite)
│   ├── assets-source/  Originais que não vão para o site: logo enviada pela clínica e
│   │                   imagens do hero e dos procedimentos em resolução cheia
│   ├── public/       Arquivos servidos como estão: ícones, manifesto e imagens dos
│   │                 procedimentos
│   ├── scripts/      Scripts Python que geram os arquivos do site a partir dos originais
│   │                 (marca, imagem do hero, máscara do cabelo e imagens dos procedimentos)
│   └── src/          Código da aplicação (ver docs/arquitetura.md)
├── backend/          API REST (Express 5, Prisma 7, MariaDB/MySQL)
│   ├── prisma/       Schema, migrations e script de preparação do banco local
│   └── src/          Código da API: config, middlewares, utils e módulos (ver docs/arquitetura.md)
├── docs/             Documentação do projeto
├── inspiracao/       Referências visuais (fora do Git e do site)
└── .claude/          Regras, agentes e skills do Claude Code
```
