# POSCORE / Админка — публичная DEV-редакция
Публичный dev-стенд четырёх фронтендов с единым Core API и отдельной D1 БД; файлы в R2. Бизнес-данные не предзаполнены. Самостоятельная PostgreSQL редакция не изменена.
- / — сайт; /news — новости; /docs — документация.
- /lk — кабинет клиента; /admin — CRM; /service — сервис.
- /api/core — серверный API; /api/media — защищённое хранилище файлов.
- Доступ по временным учётным записям, пароль меняется при первом входе. Не вводить реальные персональные или финансовые данные.
## Разработка
Node 22.13+; npm ci; npm run db:generate (при изменении схемы); npm run dev; npm run lint; npx tsc --noEmit; npm test; npm run check:architecture; npm run build.
Для публикации используется серверный Workers/Vinext и D1/R2. Секрет DEV_BOOTSTRAP содержит только идентификаторы, email, роли и солёные хеши первоначальных паролей; APP_ORIGIN — точный публичный origin.
См. [ADR 0015](docs/decisions/0015-clean-public-dev.md), [AGENTS.md](AGENTS.md), [статус](docs/PROJECT_STATUS.md).
