> **24.12.2026 — self-host:** Вход /login?role=service, нет селектора демонстрационных организаций. Сервер сопоставляет уникальный email активного аккредитованного партнёра, возвращает только его инженеров и обращения. Смена назначенного центра ограничена. Подробности и ограничения: [ADR 0014](../decisions/0014-postgresql-self-host.md). Старые сведения о демостенде ниже исторические.

# Архитектура Портал сервиса
Изолированное приложение apps/service-portal; общий контракт packages/contracts, HTTP через packages/api-client, UI через packages/ui (кроме ядра). Общее описание: ../ARCHITECTURE.md.

Межфронтовые переходы: общий Switcher/PageLink (packages/ui/navigation.tsx), полная загрузка целевого entrypoint, без вызова RSC-маршрутизатора.

0.2: Список, создание и редактирование инженеров, график и загрузка; передача производителю снимает назначение. См. ../decisions/0003-personal-demo.md.


## 17 декабря 2026 · Единая заявка

Редактор инженеров вынесен в packages/ui/engineers для повторного использования. Привязка инженера к центру и ограничения по открытым работам сохранены.

Общий выбор viewport в app/layout.tsx и packages/ui/viewport-mode.tsx (ADR 0012).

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

## 29.12.2026 — Pull-only Portainer, ADR 0017

GitHub Actions проверяет проект, собирает девять образов в GHCR и
запускает временный smoke-стек. Portainer использует IMAGE_TAG (полный
SHA успешной CI-сборки); docker-compose.yml без build. Все 15 сервисов,
сети, persistent volumes, Drizzle и TLS остаются без изменений.
GHCR может требовать отдельной регистрации в Portainer.
