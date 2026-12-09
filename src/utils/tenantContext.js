import { AsyncLocalStorage } from 'node:async_hooks';

// Remembers "which tenant is this request for" across all async calls.
const storage = new AsyncLocalStorage();

export const currentTenant = () => storage.getStore()?.tenantId;
export const setTenant = (tenantId, fn) => storage.run({ tenantId: String(tenantId) }, fn);
// async wrapper: the await inside keeps lazy Mongoose queries in the tenant context
export const runAsTenant = (tenantId, fn) => setTenant(tenantId, async () => await fn());
