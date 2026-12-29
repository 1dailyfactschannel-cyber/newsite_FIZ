> **24.12.2026 — актуальная self-host редакция.** PostgreSQL + Drizzle/postgres.js вместо D1. Данные не предзаполняются, есть локальные учётные записи с ролями и проверкой владения. Старые описания Cloudflare, Sites identity и демостенда ниже — история, не текущие инструкции. См. [ADR 0014](decisions/0014-postgresql-self-host.md) и корневой README.

# База данных
D1 + Drizzle, schema/db: отдельные таблицы orders, customers, devices, tickets, documents, plans, articles, partners, audit и metadata. Миграции drizzle/, seed синтетический и идемпотентный. В production нормализовать связи по organization_id и customer_id, индексы, FK и constraints; отдельные Order, Payment, Shipment, Activation, License/Subscription, Accreditation, RMA; таблицы версий цен, файлов и публикаций. События outbox и журнал операций атомарны с изменением состояния.

0.2: миграция 0001 добавляет demo_workspaces(id,version,data). До первого изменения используется копия seed. Запись при совпадении версии, уникальный ключ при создании. 0000 и старые таблицы сохранены как архив; с 0.2 API их не читает. В R2 новые ключи имеют префикс пользователя. Общие старые медиа не выдаются.
