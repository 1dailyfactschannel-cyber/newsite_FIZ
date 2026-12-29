# ADR 0016 — Next.js только для website; Vite кабинеты, NestJS Core API

29.12.2026. Согласовано с владельцем проекта. Заменяет общую сборку Next
из ADR 0015, сохраняя 15 сервисов и единый публичный origin. Website —
Next standalone; три Vite SPA раздаются отдельными Nginx-контейнерами;
Core API — Nest/Fastify, транспортные модули Identity, Workspace, Media,
Health. Перенос HTTP-обработчиков выполнен один раз без дублирования
бизнес-логики; cookie, CSRF, DB и S3 контракты сохранены. Backend runtime
отдельный lockfile без Next и Vite. Вход и смена пароля — общие website
страницы; browser gate проверяет роль, API остается авторитетом.
Публичные пути неизменны. Старые миграции не менялись.
Реальные Docker/TLS/MinIO и end-to-end с PostgreSQL требуют проверки.
Последняя DEV-ветка Cloudflare не перенесена.
