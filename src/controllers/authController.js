import * as auth from '../services/authService.js';

export const register = async (req, res) => res.status(201).json(await auth.registerCompany(req.valid));
export const login = async (req, res) => res.json(await auth.login(req.valid));
export const refresh = async (req, res) => res.json(await auth.refresh(req.valid));
export const logout = async (req, res) => { await auth.logout(req.valid); res.status(204).end(); };
