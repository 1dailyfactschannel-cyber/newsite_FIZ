> **24.12.2026 — self-host:** Drizzle + postgres.js, JSONB-агрегат с ревизией, локальные аккаунты и сессии, файлы в PostgreSQL. /api/core серверно авторизует каждую операцию по роли и владельцу. /api/auth/login, change, logout. Синтетические данные только tests/fixtures. Отсутствуют онлайн-платежи, отправка в банк и email-верификация. Подробности и ограничения: [ADR 0014](../decisions/0014-postgresql-self-host.md). Старые сведения о демостенде ниже исторические.

# Core API
Маршруты: /api/core, /api/media. Исходники apps/core-api. Общие правила: ../DEVELOPMENT_RULES.md.

## 0.4.0
domain/document-sets нормализует старые папки, проверяет комплект и формирует выборку eligibleTemplates. Оплата однократно выдаёт снимок bankTemplates из заказа; никакой правки шаблонов через клиентскую команду.
См. ADR 0005 и общую документацию.

## 0.5.0 · 16.12.2026
Серверные команды шагов и журнал активности в BankForm. Проверка ревизии и оплаты, запрет перепрыгивания шагов и изменения подписанных полей. Каждая команда фиксируется вместе с аудитом. Старые документы совместимы без миграции D1.
См. ADR 0006.


23.12.2026 · requiresInvoice новых заказов, requestId идемпотентен в пространстве владельца; assignBankTemplate проверяет оплату, банк, версию и отсутствие дублей. purpose различает анкеты и банковские формы; передача в банк проверяет принятие всех форм. Архив типов расширен. См. ../decisions/0013-paid-document-workflow.md.

## 2026-12-29: самостоятельный Portainer-стек

PostgreSQL/Drizzle, отдельная одноразовая миграция, Nginx/Certbot TLS и обязательная проверка загрузки ClamAV до сохранения (422 при угрозе, 503 при отказе сканера). См. docs/PORTAINER.md. Проверить на реальном Docker до PROD; Redis/RabbitMQ/MinIO и отдельные worker/scheduler остаются задачами целевой архитектуры.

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
