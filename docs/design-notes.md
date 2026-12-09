# Design decisions (rewrite in your own words for the report)

## 1. REST API and authentication
Layers: routes -> controllers (HTTP) -> services (business rules) -> models. Zod validates input and removes unknown fields. One error handler gives one JSON format. Access token is a 15 minute JWT. Refresh token is a random string, only its SHA-256 hash is stored, and it is deleted when used (rotation) or on logout. An already issued access token stays valid until it expires (also after a role change). Passwords use bcrypt. A customer asking for someone else's ticket gets 404, a forbidden action gets 403.

## 2. Multi-tenancy
tenantId comes only from the verified JWT and is kept in AsyncLocalStorage. A Mongoose plugin adds it to every query, aggregate and new document, and throws if it is missing. Only login, refresh and logout skip it, because the tenant is not known yet. Another tenant's id simply matches nothing, so the answer is 404. Ticket numbers are unique per tenant (compound index + counter).

## 3. Socket.IO
JWT is checked in the handshake. Every socket joins tenant:<id>. Staff also join tenant:<id>:staff and each user joins user:<id>. Ticket events go to the staff room and the owner's room only, because sending them to tenant:<id> would leak them to other customers. On every connect the client emits sync and gets a snapshot through the acknowledgement, then reopens its ticket. Presence is kept in memory, so it works for one API server.

## 4. Redis
Cache key = tenant + version + owner + query string. The owner part stops a customer getting a cached staff list. A write increases the tenant's version, which invalidates all its keys at once. Login limit uses INCR with a 60 second expiry. If Redis is down, commands fail fast: cache is bypassed and the rate limit is skipped (availability chosen over strictness).

## 5. Kafka
Message key = ticketId, so all events of one ticket go to the same partition and stay in order. Publishing is not awaited, so Kafka failure does not fail the request. Limitation: such an event is lost (an outbox table would fix it). Kafka can deliver a message more than once, so the notification consumer saves handled eventIds and skips repeats. A crash exactly between sending and saving could still repeat one email. It retries 3 times (1s, 2s, 4s) and then sends the event to the DLQ so one bad message does not block the partition. Two consumer groups mean both services receive every event.

## 6. Health, logging and setup
live = process is running. ready = MongoDB down means down (503); Redis or Kafka down means degraded (200). Every request is logged as JSON with a correlation id, which is also returned in the X-Correlation-Id header and in errors. Docker Compose runs the three services.
