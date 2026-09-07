import { Resource, type ReqBody } from './base';
import type { XKOVAMutationOptions } from '../client';

export class WorkspacesResource extends Resource {
  list() {
    return this.getJson<'listWorkspaces'>('/workspaces');
  }
  retrieve(id: string) {
    return this.getJson<'getWorkspace'>(`/workspaces/${this.enc(id)}`);
  }
  update(id: string, body: ReqBody<'updateWorkspace'>, opts?: XKOVAMutationOptions) {
    return this.patchJson<'updateWorkspace'>(`/workspaces/${this.enc(id)}`, body, opts);
  }
}
