import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { Tenant, User, Ticket, Counter } from '../src/models/index.js';
import { hashPassword } from '../src/services/authService.js';
import { runAsTenant } from '../src/utils/tenantContext.js';

await connectDb();
await mongoose.connection.dropDatabase();
await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
const passwordHash = await hashPassword('Password123!');

for (const company of ['Acme', 'Globex']) {
  const tenant = await Tenant.create({ name: company });
  await runAsTenant(tenant.id, async () => {
    const make = (name, role) => User.create({
      name: `${company} ${name}`, role, passwordHash,
      email: `${name.toLowerCase().replace(' ', '')}@${company.toLowerCase()}.com`,
    });
    await make('Admin', 'admin');
    const agents = [await make('Agent 1', 'agent'), await make('Agent 2', 'agent')];
    const customers = [await make('Customer 1', 'customer'), await make('Customer 2', 'customer')];

    for (let i = 1; i <= 5; i++) {
      await Ticket.create({
        number: i,
        title: `${company} ticket ${i}`,
        description: `Sample problem number ${i}`,
        priority: ['low', 'medium', 'high'][i % 3],
        customerId: customers[i % 2]._id,
        assignee: agents[i % 2]._id,
      });
    }
    await Counter.create({ seq: 5 });
  });
}

console.log('Seeded Acme and Globex. Password for every user: Password123!');
console.log('Emails: admin@, agent1@, agent2@, customer1@, customer2@  (acme.com / globex.com)');
await mongoose.disconnect();
