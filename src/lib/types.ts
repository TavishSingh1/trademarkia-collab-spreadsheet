export type UserIdentity = {
  uid: string;
  name: string;
  color: string;
};

export type SpreadsheetCell = {
  raw: string;
  updatedAt: number;
  updatedBy: string;
};

export type SpreadsheetDoc = {
  id: string;
  title: string;
  author: string;
  updatedAt: number;
  createdAt: number;
};

export type Presence = {
  uid: string;
  name: string;
  color: string;
  activeAt: number;
};
