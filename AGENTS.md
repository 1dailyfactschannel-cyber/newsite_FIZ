# Обязательные правила проекта «Админка»
Прочитай docs/MASTER_PLAN.md, ARCHITECTURE.md, BUSINESS_LOGIC.md, DEVELOPMENT_RULES.md и PROJECT_STATUS.md перед любой задачей. Затем прочитай README, ARCHITECTURE, BUSINESS_LOGIC, API, CHANGELOG и TODO затронутого фронтенда/ядра.
- Четыре независимые границы приложений: website, customer-portal, admin-portal, service-portal. Единственный источник бизнес-данных — Core API.
- UI не содержит авторитетных бизнес-правил и никогда не обращается к БД. API маршруты — транспорт, сценарии — application, инварианты — domain, DB/интеграции — infrastructure. Domain зависит только от контрактов и чистых функций.
- Строгий TypeScript. Не применяй any, @ts-ignore, копирование компонентов, циклические зависимости или временные костыли. Общие UI/контракты/API-клиент — packages/. Не создавай абстракции без необходимости.
- Каждый этап заявки, заказа, оплаты, доставки, регистрации и ремонта моделируется отдельно. Смена статуса проверяется сервером. Не хранить платёжные карточные реквизиты в CRM.
- Авторизация серверная, deny by default, изоляция организация/филиал/объект. Демо-владелец и переключатели персонажей НЕ являются production RBAC. Публичная публикация демонстрационного сайта разрешена владельцем проекта. Доступ к персональным демоданным — только после серверной авторизации, в изолированном пространстве пользователя; реальные персональные и платёжные данные запрещены до production IAM/RBAC.
- Перед завершением: typecheck, lint, тесты, сборка, ручная проверка изменённых сценариев. Ошибки исправить в исходном слое.
- Обновить общие docs/CHANGELOG.md, PROJECT_STATUS.md, BACKLOG.md и локальные CHANGELOG/TODO/архитектуру, если затронуты. Новые архитектурные решения — docs/decisions/. Документируй ограничения честно.
- Не изменять применённые миграции. Не добавлять секреты, личные данные или токены в исходники.

Для задач POSCORE применяй adminka-result, если доступен. По умолчанию сообщай только краткий проверенный итог, существенные ограничения и ссылку. Не сокращай проверки ради краткости.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
