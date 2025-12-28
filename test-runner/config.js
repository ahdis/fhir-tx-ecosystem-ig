/**
 * Configuration for FHIR Terminology Server testing
 */

export const config = {
  // Default FHIR server URL
  fhirServer: process.env.FHIR_SERVER || 'https://tx.fhir.org/r5',

  // API key if required
  apiKey: process.env.FHIR_API_KEY || '',

  // Test filter (optional - only run tests matching this string)
  testFilter: process.env.TEST_FILTER || '',

  // Mode filters (comma-separated list of modes to run)
  modes: process.env.TEST_MODES ? process.env.TEST_MODES.split(',') : ['general'],

  // FHIR version
  fhirVersion: process.env.FHIR_VERSION || 'R5',

  // Output directory for failed tests
  outputDir: process.env.TEST_OUTPUT || './test-results',

  // Verbose logging
  verbose: process.env.VERBOSE === 'true',
};

// Helper to get server URL with proper path
export function getServerUrl(operation) {
  const baseUrl = config.fhirServer.replace(/\/$/, ''); // Remove trailing slash

  switch (operation) {
    case 'metadata':
      return `${baseUrl}/metadata`;
    case 'term-caps':
      return `${baseUrl}/metadata?mode=terminology`;
    case 'expand':
      return `${baseUrl}/ValueSet/$expand`;
    case 'validate-code':
      return `${baseUrl}/ValueSet/$validate-code`;
    case 'lookup':
      return `${baseUrl}/CodeSystem/$lookup`;
    case 'translate':
      return `${baseUrl}/ConceptMap/$translate`;
    default:
      return baseUrl;
  }
}
