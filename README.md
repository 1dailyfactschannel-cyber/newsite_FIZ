# POSCORE / Админка
Демонстрационный стенд четырёх фронтендов с единым Core API (версия 0.2). Витрина работает без входа; после входа через ChatGPT изменения видны только в личном пространстве.
Реализация проекта продолжается согласно [генеральному плану](docs/MASTER_PLAN.md).
- `/` сайт; `/news` новости; `/docs` документация.
- `/lk` личный кабинет; `/admin` CRM; `/service` сервис.
- `/api/core` общая серверная точка входа; `/api/media` загрузка изображений.
См. [AGENTS.md](AGENTS.md), [статус](docs/PROJECT_STATUS.md), [архитектуру](docs/ARCHITECTURE.md).
## Разработка
Node 22.13+; npm ci; npm run db:generate (только при изменении схемы); npm run dev; npm run lint; npx tsc --noEmit; node --import tsx --test tests/*.test.ts tests/*.test.tsx; npm run build. Локальные миграции: через Wrangler D1 (см. инфраструктуру в docs).
Демо-данные синтетические и сохраняются отдельно при первом изменении. Не вводить персональные, реальные финансовые или платёжные данные.

## Docker и Portainer

Развёртывание из GitHub использует [docker-compose.yml](docker-compose.yml). Настройка пароля, доступ и тома описаны в [инструкции для Portainer](docs/PORTAINER.md).
