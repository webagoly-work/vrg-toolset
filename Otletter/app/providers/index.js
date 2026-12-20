// Ötlettér · external providers, REQUEST-ONLY (HARNESS.md §2.7). Not built this wave: F5 designs the Data Vault one.
// GUARD: Ötlettér's side has no ability, tool or skill to build from Data Vault cells. It may only send a request
// (a cell, a building block or a full build) to the Data Vault's delegated representative agent and receive a result
// (a Pages URL over https, or an APK version). A request carries publicFeed-level data only, never a private idea or
// face data.
'use strict';
OtletterApp.providers.register('data-vault', {
  planned: true, owner: 'F5', label: 'Data Vault (tervben)', kinds: ['cell', 'block', 'build'],
  async request(kind) {
    if (!['cell', 'block', 'build'].includes(kind)) throw new Error('data-vault: unknown request kind ' + kind);
    return { ticket: null, status: 'not-connected' };
  },
  async status() { return { status: 'not-connected' }; },
});
