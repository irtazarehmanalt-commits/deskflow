import mongoose from 'mongoose';
import { currentTenant } from '../utils/tenantContext.js';

// THE one central place that enforces multi-tenancy.
export function tenantPlugin(schema) {
  schema.add({ tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true } });

  const requireTenant = () => {
    const id = currentTenant();
    if (!id) throw new Error('Tenant context missing'); // fail closed
    return id;
  };

  // every read / update / delete gets a tenantId filter
  const operations = ['find', 'findOne', 'countDocuments', 'distinct', 'updateOne', 'updateMany',
    'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace', 'replaceOne', 'deleteOne', 'deleteMany'];
  schema.pre(operations, { query: true, document: false }, function () {
    if (this.getOptions().skipTenant) return; // only used for login / refresh
    this.where({ tenantId: requireTenant() });
  });

  // every new document is stamped with the tenant of the token
  schema.pre('validate', function () {
    const id = requireTenant();
    if (this.tenantId && String(this.tenantId) !== id) throw new Error('Cross-tenant write blocked');
    this.tenantId = id;
  });

  schema.pre('aggregate', function () {
    this.pipeline().unshift({ $match: { tenantId: new mongoose.Types.ObjectId(requireTenant()) } });
  });
}
