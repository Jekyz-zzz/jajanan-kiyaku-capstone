import { query } from '../../shared/db.js';

export const referencesRepository = {
  async findCategories() {
    const { rows } = await query(
      `SELECT id::text AS id, name
       FROM public.categories
       ORDER BY id ASC`
    );
    return rows;
  },

  async findSalesChannels({ isActive } = {}) {
    const params = [];
    const whereClause = typeof isActive === 'boolean' ? (params.push(isActive), 'WHERE is_active = $1') : '';
    const { rows } = await query(
      `SELECT
         id::text AS id,
         code,
         name,
         is_online AS "isOnline",
         is_active AS "isActive"
       FROM public.sales_channels
       ${whereClause}
       ORDER BY id ASC`,
      params
    );
    return rows;
  },

  async findPaymentMethods({ isActive } = {}) {
    const params = [];
    const whereClause = typeof isActive === 'boolean' ? (params.push(isActive), 'WHERE is_active = $1') : '';
    const { rows } = await query(
      `SELECT
         id::text AS id,
         code,
         name,
         is_active AS "isActive"
       FROM public.payment_methods
       ${whereClause}
       ORDER BY id ASC`,
      params
    );
    return rows;
  },

  async findExpenseCategories({ isActive } = {}) {
    const params = [];
    const whereClause = typeof isActive === 'boolean' ? (params.push(isActive), 'WHERE is_active = $1') : '';
    const { rows } = await query(
      `SELECT
         id::text AS id,
         name,
         description,
         is_active AS "isActive"
       FROM public.expense_categories
       ${whereClause}
       ORDER BY id ASC`,
      params
    );
    return rows;
  },
};
