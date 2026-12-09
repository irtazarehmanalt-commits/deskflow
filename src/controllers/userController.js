import * as users from '../services/userService.js';

export const create = async (req, res) => res.status(201).json(await users.createUser(req.valid));
export const list = async (req, res) => res.json(await users.listUsers(req.valid));
export const get = async (req, res) => res.json(await users.getUser(req.params.id));
export const update = async (req, res) => res.json(await users.updateUser(req.params.id, req.valid, req.user));
export const remove = async (req, res) => { await users.deleteUser(req.params.id, req.user); res.status(204).end(); };
