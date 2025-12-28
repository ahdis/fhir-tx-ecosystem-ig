/**
 * Test Loader - loads and parses test-cases.json
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Load test cases from test-cases.json
 */
export function loadTestCases() {
  const testCasesPath = join(__dirname, '..', 'tests', 'test-cases.json');
  const content = readFileSync(testCasesPath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Load a resource from a relative path
 */
export function loadResource(relativePath) {
  const fullPath = join(__dirname, '..', 'tests', relativePath);
  const content = readFileSync(fullPath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Filter test suites based on configuration
 */
export function filterSuites(suites, config) {
  return suites.filter(suite => {
    // Check mode filter
    if (suite.mode && config.modes && config.modes.length > 0) {
      if (!config.modes.includes(suite.mode)) {
        return false;
      }
    }

    // Check test filter
    if (config.testFilter) {
      const hasMatchingTest = suite.tests.some(test =>
        test.name.includes(config.testFilter)
      );
      if (!hasMatchingTest) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Filter tests within a suite based on configuration
 */
export function filterTests(tests, config) {
  return tests.filter(test => {
    // Check mode filter
    if (test.mode && config.modes && config.modes.length > 0) {
      if (!config.modes.includes(test.mode)) {
        return false;
      }
    }

    // Check test filter
    if (config.testFilter && !test.name.includes(config.testFilter)) {
      return false;
    }

    return true;
  });
}

/**
 * Get all setup resources for a suite
 */
export function loadSetupResources(suite) {
  if (!suite.setup || suite.setup.length === 0) {
    return [];
  }

  return suite.setup.map(path => {
    try {
      return loadResource(path);
    } catch (error) {
      throw new Error(`Failed to load setup resource ${path}: ${error.message}`);
    }
  });
}

/**
 * Load test request parameters
 */
export function loadTestRequest(test) {
  if (!test.request) {
    return null;
  }

  try {
    return loadResource(test.request);
  } catch (error) {
    throw new Error(`Failed to load test request ${test.request}: ${error.message}`);
  }
}

/**
 * Load expected test response
 */
export function loadTestResponse(test) {
  if (!test.response) {
    throw new Error(`Test ${test.name} has no response defined`);
  }

  try {
    return loadResource(test.response);
  } catch (error) {
    throw new Error(`Failed to load test response ${test.response}: ${error.message}`);
  }
}

/**
 * Get test description
 */
export function getTestDescription(test) {
  return test.description || test.name;
}

/**
 * Check if suite/test should run based on modes
 */
export function shouldRun(item, configModes) {
  if (!item.mode) {
    // No mode specified means it should run unless 'general' is explicitly excluded
    return !configModes || configModes.length === 0 || configModes.includes('general');
  }

  // Has a mode - check if it's in the config
  return configModes && configModes.includes(item.mode);
}
