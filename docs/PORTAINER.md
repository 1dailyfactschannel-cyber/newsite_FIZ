# Portainer: самостоятельная PostgreSQL-редакция (15 сервисов)

Основана на архиве PostgreSQL от 24.12.2026; изменения DEV-ветки
Cloudflare Workers/D1 после этой даты ещё не перенесены.

## Развёртывание через GHCR (без сборки на сервере)

1. Откройте **Actions → POSCORE Portainer images** в GitHub:
   https://github.com/1dailyfactschannel-cyber/newsite_FIZ/actions.
   Дождитесь зелёного полного запуска, включая smoke job.
   Скопируйте полное значение IMAGE_TAG из Summary (SHA коммита).
   Сейчас образы собираются для linux/amd64; ARM требует отдельной сборки.
2. Если GHCR-пакеты приватны, создайте GitHub PAT **classic** только с
   read:packages (и доступом к пакетам). В Portainer → Registries → Add
   registry → GitHub: username владельца/пользователя с доступом и PAT.
   Предоставьте registry access нужному Docker environment. Публичный
   репозиторий не делает GHCR-пакеты автоматически публичными.
   Не помещайте PAT в .env, Git, Compose или переписку.
3. Docker Standalone → Stacks → Add stack → Repository.
   URL: https://github.com/1dailyfactschannel-cyber/newsite_FIZ,
   Reference: refs/heads/portainer-postgresql, Compose path: docker-compose.yml.
   Выберите GHCR registry для стека, если требуется.
4. Environment variables: перенесите значения из .env.example;
   добавьте IMAGE_TAG из успешного CI. Сгенерируйте отдельные сильные
   пароли для PostgreSQL, миграций, Redis, RabbitMQ, MinIO root и
   S3-пользователя, а также три разных начальных пароля (12–128 символов).
   Укажите настоящий ACME email. Для существующего стека сохраняйте пароли.
5. Для IP используйте PUBLIC_HOST=<публичный-IP>, TLS_MODE=ip.
   Для домена установите PUBLIC_HOST (без протокола/порта), TLS_MODE=domain,
   предварительно направьте DNS на сервер. Порты TCP 80/443 должны быть
   свободны и доступны из Интернета. Portainer 9443 не изменяется.
6. Deploy the stack. Portainer скачивает готовые образы, не запускает
   компиляцию. Дождитесь migrate (exited 0), core-api и четырёх
   фронтендов (healthy), загрузки сигнатур ClamAV и выдачи TLS Certbot.
   При обновлении дождитесь нового успешного CI, замените IMAGE_TAG,
   нажмите Pull and redeploy. Резервная копия до миграции; не удаляйте volumes.
7. Откройте https://PUBLIC_HOST; /lk, /admin, /service. Смените начальные
   пароли после входа. Для первого теста используйте только демоданные.

Для локальной Docker-сборки (не Portainer): `IMAGE_TAG=local docker compose
-f docker-compose.yml -f docker-compose.build.yml up --build -d`.
Требуется заполнить остальные env variables как обычно.

## Сервисы и потоки

14 постоянно работающих: website, customer-portal, admin-portal,
service-portal, core-api, worker, scheduler, postgres, redis, rabbitmq,
minio, clamav, nginx, certbot. migrate выполняется один раз на развёртывание.
Публичный website — единственный Next.js SSR-процесс (standalone image).
customer-portal, admin-portal, service-portal — три независимые Vite/React
сборки; каждый контейнер раздаёт только статический HTML/CSS/JS через Nginx
на внутреннем порту 3000. У них нет Node.js рантайма и паролей БД.
Core API — самостоятельный NestJS/Fastify процесс, модули Identity,
Workspace, Media, Health; сохраняется единая бизнес-логика и прежние API URL.
OpenAPI JSON: /api/openapi.json. Worker, Scheduler и migrate используют
тот же backend-образ с отдельными командами; backend runtime имеет
собственный package-lock без зависимостей Next/Vite.
Единый публичный origin: /lk, /admin, /service, /api и остальные маршруты
разводятся внутренним Nginx. Кабинеты проверяют роль по /api/auth/session
перед показом UI, Core API контролирует полномочия во всех операциях.
Первая смена пароля и вход обслуживаются общими страницами website.

Core API использует PostgreSQL (Drizzle), Redis (атомарный лимит входа 20/мин
на адрес, при отказе Redis вход недоступен), ClamAV и S3. Файл до 5 МБ:
проверка ClamAV → запись в приватный bucket → метаданные PostgreSQL.
Непроверенные/заражённые файлы отклоняются. Старые файлы в PostgreSQL
остаются доступны по прежним URL; для них сохраняется старый способ чтения.
Исходный DOCX, который парсится в браузере, не поступает на сканирование.
MinIO создаёт пользователя с ограниченной политикой на uploads/*; root
не передаётся Core API. MinIO Community AGPL не требует подписки, но исходный
проект архивирован и не поддерживается (https://github.com/minio/minio).
Из-за прекращения раздачи прежних официальных образов Dockerfile собирает
архивный Community сервер и mc из фиксированных Git-тегов Go (первая
сборка выполняется в CI, не на сервере Portainer).
Сборка предназначена для тестового стека;
для production требуется выбрать поддерживаемый S3-сервер и проверить
лицензию, обновления, доступность контейнерного образа.

Scheduler каждые 10 минут ставит долговечную задачу удаления просроченных
сессий в RabbitMQ с подтверждением публикации. Worker выполняет безопасную
повторно исполняемую операцию, подтверждает только успех/подтверждённый retry;
до 3 повторных попыток, затем DLQ. Бизнес-outbox, email/SMS, банковские
интеграции, ФН/SLA/dunning не реализованы в этом архиве.

## Эксплуатация

Только Nginx публикует порты. До выдачи TLS HTTP обслуживает лишь ACME
challenge, остальные запросы 503. Проверка обновления сертификата каждые
6 часов, Nginx проверяет обновление каждые 30 секунд. При смене PUBLIC_HOST
нужно явно перевыпустить сертификат. PostgreSQL-мигратор получает DDL-права,
приложение только DML. Инициализация ролей работает на новом томе;
изменение переменных не ротирует пароли существующих ролей/RabbitMQ.
Держите резервные копии PostgreSQL и MinIO согласованными, контролируйте
DLQ, свежесть сигнатур, TLS и использование диска. Не удаляйте тома.
Нужны интеграционные проверки на реальном Docker (в среде сборки Docker
отсутствует), настройка бэкапов, мониторинг, production IAM/RBAC и аудит.

## Локальная разработка

`npm ci`, затем `npm run dev` поднимает Next на localhost:3000, Nest на
3001, Vite на 5173/5174/5175; Next dev проксирует API и кабинеты. Укажите
DATABASE_URL и при использовании своего адреса APP_ORIGIN. Для отдельных
сборок: build:website, build:customer-portal, build:admin-portal,
build:service-portal, build:core. `npm run build` собирает всё.
В тестах проверены реальные HTTP-маршруты Nest, лимит тела, Origin, cookie,
изолированный backend runtime; Docker-проверка остаётся отдельной задачей.
Админка выдаёт предупреждение Vite о размере основного чанка (~577 КБ до gzip);
оптимизация по модулям — следующая задача.
