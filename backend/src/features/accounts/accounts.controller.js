import { ValidationError } from '../../shared/errors.js';
import { AccountIdParamSchema, AccountMutationsQuerySchema } from './accounts.schema.js';
import { getAccountBalances, getAccountMutations } from './accounts.service.js';

export function createAccountsControllers(repo) {
  return {
    async balances(_req, res, next) {
      try {
        const balances = await getAccountBalances(repo);
        res.status(200).json({
          success: true,
          data: balances,
        });
      } catch (err) {
        next(err);
      }
    },

    async mutations(req, res, next) {
      try {
        const paramResult = AccountIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const queryResult = AccountMutationsQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          const details = queryResult.error.issues
            .map((i) => `${i.path.join('.') || 'query'}: ${i.message}`)
            .join('; ');
          return next(new ValidationError(details));
        }

        const data = await getAccountMutations(paramResult.data.id, queryResult.data, repo);
        return res.status(200).json({
          success: true,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
