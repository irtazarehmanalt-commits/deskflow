# DeskFlow
Multi-tenant support-ticket SaaS backend: Node 22, Express 5, MongoDB, Socket.IO, Redis, Kafka.

## Start (Node 22 and Docker Desktop required)
```bash
npm ci
cp .env.example .env
docker compose up -d --wait
npm run seed
npm start
```
API: http://localhost:3000/api/v1 - socket test page: http://localhost:3000

To see each log separately, use three terminals instead of `npm start`:
`npm run api`, `npm run notify`, `npm run audit`.

All seeded passwords are `Password123!`. Users: `admin@`, `agent1@`, `agent2@`, `customer1@`, `customer2@` + `acme.com` or `globex.com`.

## Endpoints (/api/v1)
| Method | Path | Who |
|---|---|---|
| POST | /tenants | public (register company) |
| POST | /auth/login, /auth/refresh, /auth/logout | public |
| GET / PATCH | /tenants/me | all / admin |
| POST, GET, PATCH, DELETE | /users, /users/:id | admin |
| POST, GET | /tickets, /tickets/:id | all (customer: own only) |
| PATCH | /tickets/:id, /tickets/:id/status | admin, agent |
| DELETE | /tickets/:id, /comments/:id | admin |
| GET, POST | /tickets/:id/comments | all (customer: own only) |
| GET | /stats | all |
| GET | /audit | admin |

Health: `/health/live`, `/health/ready`.

## Demonstration
1. Open http://localhost:3000 in three tabs: `customer1@acme.com`, `agent1@acme.com`, `agent1@globex.com`.
2. Customer creates a ticket: Acme agent gets `ticket:created`, Globex agent gets nothing.
3. Agent changes status: customer gets `ticket:updated`, notify terminal logs `EMAIL SENT`.
4. `npm run replay`: notify terminal logs `duplicate event ignored`.
5. Postman: run "List tickets" twice (MISS, HIT), update a ticket, run again (MISS).
6. `npm run test:tenant`
7. Send login six times: sixth returns 429.
8. `docker compose stop redis`: tickets still return 200, `/health/ready` says degraded. Then `docker compose start redis`.
9. Set `FAIL_NOTIFY=true` in `.env`, restart `npm run notify`, change a ticket status, then `npm run dlq`. Set it back to false.
