import { Resource } from './base';

export class WorkspaceTokensResource extends Resource {
  list() {
    return this.getJson<'listWorkspaceTokens'>('/workspace-tokens');
  }
}
