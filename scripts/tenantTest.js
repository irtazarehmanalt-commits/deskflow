// Proves tenant A cannot read, update or delete tenant B's data. Run with the API running.
const API = process.env.API_URL || 'http://localhost:3000/api/v1';

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

const login = async (email) => {
  const res = await call('POST', '/auth/login', null, { email, password: 'Password123!' });
  if (res.status !== 200) throw new Error(`Login failed for ${email} (${res.status}). Run "npm run seed".`);
  return res.body;
};

let failed = 0;
const check = (name, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (expected ${expected}, got ${actual})`);
};

const acme = await login('admin@acme.com');
const globex = await login('admin@globex.com');
const A = acme.accessToken;
const B = globex.accessToken;

// data that belongs to Globex (tenant B)
const ticket = (await call('GET', '/tickets', B)).body.data[0];
const user = (await call('GET', '/users?role=agent', B)).body.data[0];
const comment = (await call('POST', `/tickets/${ticket._id}/comments`, B, { body: 'Private Globex note' })).body;

console.log('\nAcme admin trying to access Globex data:\n');
const attacks = [
  ['GET', `/tenants/${globex.user.tenantId}`],
  ['PATCH', `/tenants/${globex.user.tenantId}`, { name: 'Hacked' }],
  ['GET', `/tickets/${ticket._id}`],
  ['PATCH', `/tickets/${ticket._id}`, { title: 'Hacked title' }],
  ['PATCH', `/tickets/${ticket._id}/status`, { status: 'in_progress' }],
  ['DELETE', `/tickets/${ticket._id}`],
  ['GET', `/tickets/${ticket._id}/comments`],
  ['POST', `/tickets/${ticket._id}/comments`, { body: 'intruder' }],
  ['DELETE', `/comments/${comment._id}`],
  ['GET', `/users/${user.id}`],
  ['PATCH', `/users/${user.id}`, { name: 'Hacked' }],
  ['DELETE', `/users/${user.id}`],
];
for (const [method, path, body] of attacks) {
  check(`${method} ${path}`, (await call(method, path, A, body)).status, 404);
}

const list = (await call('GET', '/tickets?limit=100', A)).body.data;
check('Acme list contains only Acme tickets', list.every((t) => t.tenantId === acme.user.tenantId), true);

const forged = await call('POST', '/tickets', A,
  { title: 'Forged tenant', description: 'tenantId in body', tenantId: globex.user.tenantId });
check('tenantId in request body is ignored', forged.body.tenantId, acme.user.tenantId);
await call('DELETE', `/tickets/${forged.body._id}`, A);

check('Globex ticket is unchanged', (await call('GET', `/tickets/${ticket._id}`, B)).body.title, ticket.title);
await call('DELETE', `/comments/${comment._id}`, B);

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll tenant isolation checks passed');
process.exit(failed ? 1 : 0);
