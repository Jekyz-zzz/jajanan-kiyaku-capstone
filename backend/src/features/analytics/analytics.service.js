import { analyticsRepository } from './analytics.repository.js';

export async function getAnalyticsOverview(filters = {}, repo = analyticsRepository) {
  return repo.getOverview(filters);
}

export async function getAnalyticsDailySeries(filters = {}, repo = analyticsRepository) {
  return repo.getDailySeries(filters);
}

export async function getAnalyticsProducts(filters = {}, repo = analyticsRepository) {
  return repo.getProducts(filters);
}
