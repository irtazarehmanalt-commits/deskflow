import { AuditLog } from '../models/index.js';

export const list = async (req, res) => {
  const { page, limit } = req.valid;
  const [data, total] = await Promise.all([
    AuditLog.find().sort({ occurredAt: -1 }).skip((page - 1) * limit).limit(limit),
    AuditLog.countDocuments(),
  ]);
  res.json({ data, page, limit, total });
};
