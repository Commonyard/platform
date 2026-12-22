// The two rules that protect the main branch of every project. Tried on the real GitHub on 22 December 2026.
const ACTIONS_APP = 15368;

export type Ruleset = {
  name: string;
  target: 'branch';
  enforcement: string;
  bypass_actors: { actor_type: string; actor_id: number; bypass_mode: string }[];
  conditions: { ref_name: { include: string[]; exclude: string[] } };
  rules: { type: string; parameters?: Record<string, unknown> }[];
};

export const ONLY_COMMONYARD = 'only-commonyard';
export const WITHOUT_EXCEPTION = 'checks-without-exception';

const onMain = (name: string, rules: Ruleset['rules'], bypass_actors: Ruleset['bypass_actors'] = []): Ruleset => ({
  name, target: 'branch', enforcement: 'active', bypass_actors, rules, conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
});

/** Only our app can change main, and only through a pull request. */
export const onlyCommonyard = (appId: number) =>
  onMain(ONLY_COMMONYARD, [{ type: 'update', parameters: { update_allows_fetch_and_merge: false } }],
    [{ actor_type: 'Integration', actor_id: appId, bypass_mode: 'pull_request' }]);

/** Applies to everyone, our app included. */
export const forEveryone = (checks: string[]) => onMain(WITHOUT_EXCEPTION, [
  { type: 'deletion' },
  { type: 'non_fast_forward' },
  {
    type: 'pull_request',
    parameters: {
      required_approving_review_count: 0, dismiss_stale_reviews_on_push: false, require_code_owner_review: false,
      require_last_push_approval: false, required_review_thread_resolution: false,
    },
  },
  {
    type: 'required_status_checks',
    parameters: {
      strict_required_status_checks_policy: false,
      required_status_checks: checks.map((context) => ({ context, integration_id: ACTIONS_APP })),
    },
  },
]);
