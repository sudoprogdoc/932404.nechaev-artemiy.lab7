# Tickets API для билетов на мероприятие

REST API для билетов на мероприятие на **Node.js + Express + SQLite**.
Учебный проект: CRUD-операции, REST-маршруты и транзакции SQLite.

## Запуск

```bash
npm install
npm start
```

Сервер: **http://localhost:3000**
При первом запуске сам создастся файл `tickets.db` и таблица `tickets`.


## Структура

```
app.js   — Express-маршруты и функции работы с БД
db.js    — подключение к SQLite и создание таблицы
```

---

## Таблица `tickets`

| Поле        | Тип     | Описание              |
|-------------|---------|-----------------------|
| `id`        | INTEGER | PK, автоинкремент     |
| `event_id`  | INTEGER | ID мероприятия        |
| `type`      | TEXT    | `general` или `vip`   |
| `price`     | REAL    | цена (>= 0)           |
| `remaining` | INTEGER | остаток мест (>= 0)   |

---

## Маршруты

### GET /api/tickets
Все билеты. С `?event_id=7` — только для мероприятия 7.

```bash
curl http://localhost:3000/api/tickets
curl "http://localhost:3000/api/tickets?event_id=7"
```

### GET /api/tickets/:id
Один билет по id. Если нет — `404`.

### POST /api/tickets
Создать билет.

```bash
curl -X POST http://localhost:3000/api/tickets \
  -H "Content-Type: application/json" \
  -d '{"event_id":7,"type":"general","price":1500,"remaining":5}'
```

Ответ: `201` + созданный билет.

### POST /api/tickets/:id/purchase
Купить билеты (по умолчанию 1 шт.).

```bash
curl -X POST http://localhost:3000/api/tickets/1/purchase \
  -H "Content-Type: application/json" \
  -d '{"quantity":2}'
```

Ответ: `{ "success": true, "remaining": 3 }`

Ошибки:
- `404` — билет не найден
- `400` — не хватает билетов

### DELETE /api/tickets/:id
Удалить билет. `204` при успехе, `404` если не найден.

---

## Как работает покупка (транзакция)

Чтобы остаток не ушёл в минус при одновременных запросах, покупка идёт в транзакции:

1. `BEGIN IMMEDIATE` — блокируем запись.
2. `SELECT remaining` — проверяем, что билет существует (иначе `404`).
3. `UPDATE tickets SET remaining = remaining - ? WHERE id = ? AND remaining >= ?`
   — уменьшаем остаток **только если билетов хватает**.
4. Если `changes === 0` — строка не обновилась, билетов не хватает → `ROLLBACK`, `400 Not enough tickets remaining`.
5. Иначе `COMMIT`, возвращаем новый остаток.

Плюс в схеме стоит `CHECK(remaining >= 0)` как второй рубеж защиты от отрицательного остатка.

Это гарантирует, что два покупателя одновременно не заберут последний билет.