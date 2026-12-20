import { env } from '../../shared/env.js';
import { askFastApi } from './fastapi.service.js';
import { askFinancialAssistant } from './ai.service.js';

export function createAiControllers(deps = {}) {
  return {
    async ask(req, res, next) {
      try {
        // Only the daily-report lane uses the optional FastAPI bridge.
        const useFastApi = req.body.topic !== 'hpp_and_balance' &&
          Boolean(deps.fastApiUrl ?? env.FASTAPI_CHAT_URL);
        const result = useFastApi
          ? await askFastApi(req.body, req.get('Authorization'), deps)
          : await askFinancialAssistant(req.body.question, {
            ...deps,
            user: req.user,
            date: req.body.date,
            outletId: req.body.outletId,
          });
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}
