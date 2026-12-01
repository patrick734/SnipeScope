/** The message a staker signs (free, no transaction) to see the live feed without delay. */
export function accessMessage(address: string, issued: number) {
  return `SnipeScope live feed\nWallet: ${address.toLowerCase()}\nIssued: ${issued}`;
}

/** How long a signature is accepted. */
export const ACCESS_TTL_SECONDS = 7 * 24 * 3600;
