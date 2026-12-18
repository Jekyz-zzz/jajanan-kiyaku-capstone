import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createNotesControllers } from './notes.controller.js';
import {
  AddNoteItemsSchema,
  CreateNoteSchema,
  ParseWhatsappSchema,
  PayNoteSchema,
} from './notes.schema.js';

/**
 * Legacy isolated FR-002 Notes router.
 *
 * Superseded by `/api/v1/order-reader` (WhatsApp parsing) and
 * `/api/v1/transactions` (`DRAFT` / `SALE` / `CANCELLED` lifecycle).
 * Kept isolated: `auth.middleware.js` rejects legacy `'owner'`/`'employee'`
 * tokens with 401, and `requireRole('owner', 'employee')` blocks valid
 * `ADMIN_PUSAT`/`KASIR` tokens with 403 so unmigrated `order_notes` queries
 * cannot be reached. Do not add Kiyaku roles without full schema reconciliation.
 */
export function createNotesRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createNotesControllers(repo);

  router.use(authenticate, requireRole('owner', 'employee'));

  router.get('/catalog', controllers.catalog);
  router.post('/parse-whatsapp', validateBody(ParseWhatsappSchema), controllers.parseWhatsapp);
  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(CreateNoteSchema), controllers.create);
  router.post('/:id/items', validateBody(AddNoteItemsSchema), controllers.addItems);
  router.post('/:id/pay', validateBody(PayNoteSchema), controllers.pay);

  return router;
}
