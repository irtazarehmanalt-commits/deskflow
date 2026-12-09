import * as tickets from '../services/ticketService.js';

const sendCached = (res, { value, hit }) => res.set('X-Cache', hit ? 'HIT' : 'MISS').json(value);

export const create = async (req, res) => res.status(201).json(await tickets.createTicket(req.valid, req.user));
export const list = async (req, res) => sendCached(res, await tickets.listTickets(req.valid, req.user));
export const stats = async (req, res) => sendCached(res, await tickets.getStats(req.user));
export const get = async (req, res) => res.json(await tickets.findTicket(req.params.id, req.user));
export const update = async (req, res) => res.json(await tickets.updateTicket(req.params.id, req.valid, req.user));
export const status = async (req, res) => res.json(await tickets.changeStatus(req.params.id, req.valid.status, req.user));
export const remove = async (req, res) => { await tickets.deleteTicket(req.params.id, req.user); res.status(204).end(); };
export const listComments = async (req, res) => res.json(await tickets.listComments(req.params.id, req.valid, req.user));
export const addComment = async (req, res) => res.status(201).json(await tickets.addComment(req.params.id, req.valid.body, req.user));
export const removeComment = async (req, res) => { await tickets.deleteComment(req.params.id, req.user); res.status(204).end(); };
