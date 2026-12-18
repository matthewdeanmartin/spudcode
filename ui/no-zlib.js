// The shell's gzip utilities require native Node zlib.
export const constants={};
export function gzipSync(){throw Error('gzip is unavailable in this browser shell')}
export const gunzipSync=gzipSync;
