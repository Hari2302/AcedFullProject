const service = require("./teacherPayment.service");
const actor = (req) => req.user?.displayName || req.user?.userName || req.user?.UserName || "ADMIN";
exports.getOverview = async (req, res, next) => { try { res.json(await service.getOverview(req.query.period)); } catch (err) { next(err); } };
exports.list = async (req, res, next) => { try { res.json(await service.list(req.query.period)); } catch (err) { next(err); } };
exports.create = async (req, res, next) => { try { res.status(201).json(await service.createPayout({ ...req.body, createdBy: actor(req) })); } catch (err) { next(err); } };

exports.webhook = async (req, res, next) => { try { await service.handleWebhook(req.headers["x-razorpay-signature"], req.rawBody, req.body); res.status(200).json({ received: true }); } catch (err) { next(err); } };


exports.sync = async (req, res, next) => { try { res.json(await service.syncPayout(req.params.id)); } catch (err) { next(err); } };

