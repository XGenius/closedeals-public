import * as users from "./users";
import * as settings from "./settings";
import * as jobs from "./jobs";
import * as companies from "./companies";
import * as contacts from "./contacts";
import * as deals from "./deals";
import * as tasks from "./tasks";
import * as meetings from "./meetings";
import * as activities from "./activities";
import * as documents from "./documents";
import * as notifications from "./notifications";
import * as email from "./email";
import * as intelligence from "./intelligence";
import * as inbound from "./inbound";
import * as oauth from "./oauth";
import * as teams from "./teams";

export const storage = {
  ...users,
  ...settings,
  ...jobs,
  ...companies,
  ...contacts,
  ...deals,
  ...tasks,
  ...meetings,
  ...activities,
  ...documents,
  ...notifications,
  ...email,
  ...intelligence,
  ...inbound,
  ...oauth,
  ...teams,
};

export * from "./users";
export * from "./settings";
export * from "./jobs";
export * from "./companies";
export * from "./contacts";
export * from "./deals";
export * from "./tasks";
export * from "./meetings";
export * from "./activities";
export * from "./documents";
export * from "./notifications";
export * from "./email";
export * from "./intelligence";
export * from "./inbound";
export * from "./oauth";
export * from "./teams";
