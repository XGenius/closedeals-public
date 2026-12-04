/**
 * Application version management
 * 
 * This file tracks the current version of the application.
 * Update this when making releases.
 */

export const VERSION = '1.0.0';
export const BUILD_DATE = new Date().toISOString().split('T')[0];

export function getVersionInfo() {
  return {
    version: VERSION,
    buildDate: BUILD_DATE,
    environment: process.env.NODE_ENV || 'development',
  };
}
