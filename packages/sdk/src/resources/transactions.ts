import { Resource, type Query } from './base';

export class TransactionsResource extends Resource {
  list(query: Query<'listTransactions'> = {} as Query<'listTransactions'>) {
    return this.getJson<'listTransactions'>('/transactions', query);
  }
}
