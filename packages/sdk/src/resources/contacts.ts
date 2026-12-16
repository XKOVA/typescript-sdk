import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class ContactsResource extends Resource {
  list(query: Query<'listContacts'>) {
    return this.getJson<'listContacts'>('/contacts', query);
  }
  create(
    query: Query<'createContact'>,
    body: ReqBody<'createContact'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createContact'>(
      '/contacts',
      body,
      opts,
      query as Record<string, string>,
    );
  }
  retrieve(id: string, query: Query<'getContact'>) {
    return this.getJson<'getContact'>(`/contacts/${this.enc(id)}`, query);
  }
  update(
    id: string,
    query: Query<'updateContact'>,
    body: ReqBody<'updateContact'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.patchJson<'updateContact'>(
      `/contacts/${this.enc(id)}`,
      body,
      opts,
      query as Record<string, string>,
    );
  }
  delete(
    id: string,
    query: Query<'deleteContact'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.deleteJson<'deleteContact'>(
      `/contacts/${this.enc(id)}`,
      opts,
      query as Record<string, string>,
    );
  }
  /** Look up contacts with optional cursor pagination. */
  search(
    body: ReqBody<'searchContacts'>,
    opts?: XKOVAMutationOptions,
    query: Query<'searchContacts'> = {},
  ) {
    return this.postJson<'searchContacts'>('/contacts/search', body, opts, query);
  }
}
