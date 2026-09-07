import { Resource } from './base';

export class ChainsResource extends Resource {
  listAvailable() {
    return this.getJson<'listAvailableChains'>('/chains/available');
  }
}
