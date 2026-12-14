import { requireSupabaseClient } from '../lib/supabase';
import type {
  AdminUsersPayload,
  AdminUserSummary,
  SubscriptionPlan,
} from '../types/budget';

export class AdminServiceError extends Error {
  readonly code?: string;
  readonly isForbidden: boolean;

  constructor(cause: unknown) {
    const pg = (cause ?? {}) as { code?: string; message?: string };
    const message =
      cause instanceof Error ? cause.message : pg.message || 'Admin request failed';
    const isForbidden =
      pg.code === '42501' || /forbidden|owner role required|permission denied/i.test(message);

    super(message);
    this.name = 'AdminServiceError';
    this.code = pg.code;
    this.isForbidden = isForbidden;
  }
}

export const adminService = {
  async listUsers(searchQuery = ''): Promise<AdminUsersPayload> {
    const client = requireSupabaseClient();
    const { data, error } = await client.rpc('admin_list_users', {
      search_query: searchQuery.trim(),
    });
    if (error) {
      throw new AdminServiceError(error);
    }
    const payload = data as AdminUsersPayload | null;
    if (!payload || !payload.stats || !Array.isArray(payload.users)) {
      throw new Error('Invalid response from admin_list_users');
    }
    return payload;
  },

  async updateSubscription(params: {
    targetUserId: string;
    nextPlan: SubscriptionPlan;
    nextExpiresAt: string | null;
  }): Promise<Partial<AdminUserSummary>> {
    const client = requireSupabaseClient();
    const { data, error } = await client.rpc('admin_update_subscription', {
      target_user_id: params.targetUserId,
      next_plan: params.nextPlan,
      next_expires_at: params.nextPlan === 'free' ? null : params.nextExpiresAt,
    });
    if (error) {
      throw new AdminServiceError(error);
    }
    return (data ?? {}) as Partial<AdminUserSummary>;
  },
};
