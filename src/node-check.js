// Runs before anything else is loaded, so keep this file to syntax that very
// old Node versions can still parse.

export const MIN_NODE = 22;
export const NODE_MESSAGE = `codegrowth needs Node ${MIN_NODE} or newer. Get it at https://nodejs.org/`;

// Returns an exit code when this Node is too old, or null to carry on.
// Session hooks stay silent (exit 0) so they never get in the way of a session;
// commands a person runs get one clear line.
export function checkNode(argv, version, stderr) {
  const major = Number(String(version).split('.')[0]);
  if (major >= MIN_NODE) return null;
  if (argv[0] === 'hook') return 0;
  stderr.write(`${NODE_MESSAGE} (this is Node ${version}).\n`);
  return 1;
}
