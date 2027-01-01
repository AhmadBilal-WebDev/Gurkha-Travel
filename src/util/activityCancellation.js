import moment from 'moment';

/**
 * Shared activity cancellation rules (listing / detail / checkout / voucher / invoice):
 * - Uses { from, amount } only (no time_duration / hours)
 * - amount 0 / 0.0 → free cancellation
 * - amount > 0 but `from` still in the future → free until that date
 * - amount > 0 and `from` has passed → not free / charged window active
 */

export function getActivityCancelPolicy(cancellationPolicy) {
  if (!cancellationPolicy) return null;
  if (typeof cancellationPolicy === 'string') return cancellationPolicy;
  return cancellationPolicy.cancel_policy || null;
}

export function getActivityCancellationPolicies(cancellationPolicy) {
  if (!cancellationPolicy) return [];
  if (Array.isArray(cancellationPolicy)) return cancellationPolicy;
  if (Array.isArray(cancellationPolicy.cancellation_policies)) {
    return cancellationPolicy.cancellation_policies;
  }
  return [];
}

export function getActivityPolicyAmount(policy) {
  const amount = Number(policy?.amount ?? policy?.original_amount);
  return Number.isFinite(amount) ? amount : null;
}

export function parseActivityPolicyDate(policy) {
  const raw = policy?.from || policy?.dateFrom;
  if (!raw) return null;
  const date = moment.utc(raw);
  return date.isValid() ? date : null;
}

function mapDatedPolicies(policies = []) {
  return policies
    .map((policy) => {
      const amount = getActivityPolicyAmount(policy);
      if (amount == null) return null;
      const date = parseActivityPolicyDate(policy);
      if (!date) {
        // No date, but fee is zero → free
        return amount === 0 ? { date: null, amount: 0, policy } : null;
      }
      return { date, amount, policy };
    })
    .filter(Boolean);
}

/**
 * @returns {{
 *   kind: 'free' | 'non-refundable' | 'unknown',
 *   deadline: import('moment').Moment | null,
 *   deadlineLabel: string | null,
 *   earliestChargeAmount: number | null,
 * }}
 */
export function getActivityCancellationDisplay(cancellationPolicy) {
  const cancelPolicy = getActivityCancelPolicy(cancellationPolicy);
  const policies = getActivityCancellationPolicies(cancellationPolicy);

  if (!cancellationPolicy || cancelPolicy === 'non-refundable') {
    return {
      kind: 'non-refundable',
      deadline: null,
      deadlineLabel: null,
      earliestChargeAmount: null,
    };
  }

  if (cancelPolicy && cancelPolicy !== 'refundable') {
    return {
      kind: 'non-refundable',
      deadline: null,
      deadlineLabel: null,
      earliestChargeAmount: null,
    };
  }

  if (!policies.length) {
    return {
      kind: 'unknown',
      deadline: null,
      deadlineLabel: null,
      earliestChargeAmount: null,
    };
  }

  const dated = mapDatedPolicies(policies);
  if (!dated.length) {
    return {
      kind: 'unknown',
      deadline: null,
      deadlineLabel: null,
      earliestChargeAmount: null,
    };
  }

  const charged = dated.filter((item) => item.amount > 0 && item.date);
  if (!charged.length) {
    // All amounts are 0 / 0.0 → free cancellation
    const earliest = dated.find((item) => item.date) || null;
    return {
      kind: 'free',
      deadline: earliest?.date || null,
      deadlineLabel: earliest?.date ? earliest.date.format('D MMM YYYY') : null,
      earliestChargeAmount: 0,
    };
  }

  const earliestCharge = charged.reduce((a, b) =>
    a.date.isBefore(b.date) ? a : b
  );
  const now = moment.utc();

  if (now.isBefore(earliestCharge.date)) {
    return {
      kind: 'free',
      deadline: earliestCharge.date,
      deadlineLabel: earliestCharge.date.format('D MMM YYYY'),
      earliestChargeAmount: earliestCharge.amount,
    };
  }

  return {
    kind: 'non-refundable',
    deadline: earliestCharge.date,
    deadlineLabel: earliestCharge.date.format('D MMM YYYY'),
    earliestChargeAmount: earliestCharge.amount,
  };
}

/** Listing badge helper */
export function hasActivityFreeCancellation(itemOrPolicy) {
  const policy =
    itemOrPolicy?.cancellation_policy != null
      ? itemOrPolicy.cancellation_policy
      : itemOrPolicy;
  return getActivityCancellationDisplay(policy).kind === 'free';
}
