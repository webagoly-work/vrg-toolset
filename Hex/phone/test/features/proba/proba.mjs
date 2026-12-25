import { connect } from '/_hex/client.mjs';
const hex = await connect();
document.body.dataset.saved = JSON.stringify(await hex.read('state'));
hex.onFlush(() => hex.write('state', { left: true }));
document.documentElement.dataset.done = '';
