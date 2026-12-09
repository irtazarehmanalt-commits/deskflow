import { Tenant } from '../models/index.js';
import { notFound } from '../utils/errors.js';

// a user can only ever see their own tenant
async function own(req) {
  const id = req.params.id === 'me' ? req.user.tenantId : req.params.id;
  const tenant = id === req.user.tenantId && (await Tenant.findById(id));
  if (!tenant) throw notFound('Tenant');
  return tenant;
}

export const get = async (req, res) => res.json(await own(req));
export const update = async (req, res) => {
  const tenant = await own(req);
  tenant.name = req.valid.name;
  res.json(await tenant.save());
};
