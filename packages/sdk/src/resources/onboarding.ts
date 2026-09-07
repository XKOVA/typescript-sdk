import { Resource, type ReqBody } from './base';
import type { XKOVAMutationOptions } from '../client';

export class OnboardingResource extends Resource {
  completeSetup(body: ReqBody<'completeOnboardingSetup'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'completeOnboardingSetup'>('/onboarding/setup', body, opts);
  }

  getStatus() {
    return this.getJson<'getOnboardingStatus'>('/onboarding/status');
  }
}
