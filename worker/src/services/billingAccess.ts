/**
 * Billing seam, public build.
 *
 * The hosted CloseDeals service gates the product on a subscription. The
 * open-source edition has no billing, so every account has full access. This
 * file replaces worker/src/services/billingAccess.ts in the public export and
 * keeps the same exports the rest of the Worker imports.
 */
export interface BillingAccess {
  status: string;
  hasSubscription: boolean;
  accessBlocked: boolean;
  exempt: boolean;
  grandfathered: boolean;
  billingExempt: boolean;
  lifetime: boolean;
  trialEndsAt: string | null;
}

export async function resolveBillingAccess(_userId: string): Promise<BillingAccess> {
  return {
    status: "open_source",
    hasSubscription: true,
    accessBlocked: false,
    exempt: true,
    grandfathered: false,
    billingExempt: false,
    lifetime: false,
    trialEndsAt: null,
  };
}
