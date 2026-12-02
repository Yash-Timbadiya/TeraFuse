/** Shapes shared by the API routes and the browser UI. Session tokens never appear here. */

export type PublicAccount = {
  id: string;
  label: string;
  host: string;
  /** Index into the account colour palette; fixed when the account is connected. */
  color: number;
  addedAt: number;
  avatar?: string;
};

export type Entry = {
  accountId: string;
  path: string;
  name: string;
  isDir: boolean;
  size: number;
  /** Unix seconds. */
  mtime: number;
  thumb?: string;
  preview?: string;
  md5?: string;
};

export type AccountIssue = {
  accountId: string;
  message: string;
  expired: boolean;
};

export type Listing = {
  entries: Entry[];
  issues: AccountIssue[];
  truncated: boolean;
};

export type Quota = {
  total: number;
  used: number;
};

export type ApiError = {
  error: string;
  expired?: boolean;
};
