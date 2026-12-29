> **24.12.2026 — self-host:** Вход /login?role=service, нет селектора демонстрационных организаций. Сервер сопоставляет уникальный email активного аккредитованного партнёра, возвращает только его инженеров и обращения. Смена назначенного центра ограничена. Подробности и ограничения: [ADR 0014](../decisions/0014-postgresql-self-host.md). Старые сведения о демостенде ниже исторические.

# API
/service
Использует контракты ../API_CONTRACTS.md.

0.2: GET /api/core — {data, signedIn}; 401 инициирует предложение входа. POST /api/core в личном контексте.

## 29.12.2026 — Portainer: 15 сервисов (ADR 0015)

Четыре HTTP-процесса фронтендов + Core API с общим образом, SSR через HTTP,
PostgreSQL/Drizzle, Redis для лимита входа, RabbitMQ с worker/scheduler
(очистка истёкших сессий, retry/DLQ), MinIO для приватных проверенных
ClamAV вложений, Nginx + Certbot, одноразовые миграции. Единый origin.
См. [инструкцию](../PORTAINER.md) и ADR 0015. Это тестовый стек; отдельные
фронтенд-сборки, бизнес-outbox, интеграции, production IAM/RBAC,
поддерживаемая замена MinIO Community и Docker-интеграция остаются задачами.

## 29.12.2026 — Независимые фронтенды и NestJS (ADR 0016)

Next.js только website; customer/admin/service — Vite/React SPA в отдельных
статических Nginx-образах. Core API NestJS/Fastify, отдельный backend runtime
с модулями Identity/Workspace/Media/Health; API и бизнес-правила сохранены.
PostgreSQL/Drizzle и инфраструктура из ADR 0015 неизменны; 14 постоянных
контейнеров + migrate. Единый origin, вход/смена пароля через website,
роль проверяет Core API. Прочие бизнес-job, production IAM, интеграции,
поддерживаемая замена MinIO и интеграционные проверки Docker остаются задачами.
