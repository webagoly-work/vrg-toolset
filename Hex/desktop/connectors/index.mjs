// The connectors HEX knows; each is off until it is switched on in the settings. Shape: core/connectors.mjs.
import { createClaudeCode } from './claude-code/index.mjs';

export const CONNECTORS = [createClaudeCode()];
