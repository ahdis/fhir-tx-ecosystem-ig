/**
 * FHIR Terminology Server Test Suite
 *
 * This file generates vitest tests from the test-cases.json file
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { config } from './config.js';
import { FhirClient } from './fhir-client.js';
import { matchFhirResource } from './matcher.js';
import {
  loadTestCases,
  loadSetupResources,
  loadTestRequest,
  loadTestResponse,
  filterSuites,
  filterTests,
} from './test-loader.js';

// Load all test cases
const testCasesData = loadTestCases();
const client = new FhirClient(config.fhirServer, config.apiKey);

// Filter suites based on configuration
const suites = filterSuites(testCasesData.suites, config);

console.log(`\nFHIR Terminology Server Test Suite`);
console.log(`Server: ${config.fhirServer}`);
console.log(`Version: ${config.fhirVersion}`);
console.log(`Modes: ${config.modes.join(', ')}`);
if (config.testFilter) {
  console.log(`Filter: ${config.testFilter}`);
}
console.log(`\nRunning ${suites.length} test suites\n`);

// Generate test suites
suites.forEach(suite => {
  describe(suite.name, () => {
    // Setup: Upload resources before running tests
    beforeAll(async () => {
      const setupResources = loadSetupResources(suite);

      if (setupResources.length > 0) {
        console.log(`  Setting up ${setupResources.length} resources for suite: ${suite.name}`);

        for (const resource of setupResources) {
          try {
            await client.uploadResource(resource);
            if (config.verbose) {
              console.log(`    ✓ Uploaded ${resource.resourceType}/${resource.id}`);
            }
          } catch (error) {
            console.warn(`    ⚠ Failed to upload ${resource.resourceType}/${resource.id}: ${error.message}`);
            // Continue with other resources
          }
        }
      }
    }, 60000); // 60 second timeout for setup

    // Filter and generate tests
    const tests = filterTests(suite.tests, config);

    tests.forEach(test => {
      it(test.description || test.name, async () => {
        // Load request parameters if present
        const requestParams = loadTestRequest(test);

        // Execute the operation
        const actualResponse = await client.executeOperation(test.operation, requestParams);

        // Load expected response
        const expectedResponse = loadTestResponse(test);

        // Compare responses
        const matchResult = matchFhirResource(expectedResponse, actualResponse, {
          ignoreArrayOrder: true,
          verbose: config.verbose,
        });

        if (!matchResult.matches) {
          console.error(`\n  Test failed: ${test.name}`);
          console.error(`  Errors:`);
          matchResult.errors.forEach(err => {
            console.error(`    - ${err.path}: ${err.message}`);
          });

          if (config.verbose) {
            console.error(`\n  Expected:`, JSON.stringify(expectedResponse, null, 2));
            console.error(`\n  Actual:`, JSON.stringify(actualResponse, null, 2));
          }
        }

        // Assert that the responses match
        expect(matchResult.matches, `Response does not match expected output:\n${matchResult.errors.map(e => `  ${e.path}: ${e.message}`).join('\n')}`).toBe(true);
      }, 30000); // 30 second timeout per test
    });

    if (tests.length === 0) {
      it.skip('No tests match the current filter', () => {});
    }
  });
});

if (suites.length === 0) {
  describe('No test suites', () => {
    it.skip('No suites match the current filter', () => {});
  });
}
