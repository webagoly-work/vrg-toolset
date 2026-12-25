// The connectors HEX knows; each is off until it is switched on in the settings. Shape: core/connectors.mjs.
import { createClaudeCode } from './claude-code/index.mjs';
import { createHexStack } from './hex-stack/index.mjs';

export const CONNECTORS = [createClaudeCode(), createHexStack()];
