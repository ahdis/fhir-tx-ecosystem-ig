/**
 * FHIR Resource Matcher - handles special comparison patterns
 *
 * Supports:
 * - $id$ - matches any FHIR id
 * - $uuid$ - matches UUID pattern
 * - $instant$ / $datetime$ - matches FHIR instant/datetime
 * - $url$ - matches any URL
 * - $string$ - matches any non-empty string
 * - $token$ - matches any token (alphanumeric with - . _)
 * - $date$ - matches date or datetime
 * - $version$ - matches version number
 * - $semver$ - matches semantic version
 * - $optional$ - marks a property as optional
 * - $optional-properties$ - array of property names that are optional
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSTANT_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const DATE_REGEX = /^\d{4}(-\d{2}(-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2}))?)?)?$/;
const ID_REGEX = /^[A-Za-z0-9\-\.]{1,64}$/;
const URL_REGEX = /^https?:\/\/.+$/;
const TOKEN_REGEX = /^[A-Za-z0-9\-\._]+$/;
const VERSION_REGEX = /^\d+(\.\d+)*$/;
const SEMVER_REGEX = /^\d+\.\d+\.\d+(-[A-Za-z0-9\-\.]+)?(\+[A-Za-z0-9\-\.]+)?$/;

export class FhirMatcher {
  constructor(options = {}) {
    this.ignoreArrayOrder = options.ignoreArrayOrder !== false; // Default true
    this.verbose = options.verbose || false;
    this.errors = [];
  }

  /**
   * Compare expected and actual FHIR resources
   */
  match(expected, actual, path = 'root') {
    this.errors = [];
    this.compareValue(expected, actual, path);
    return {
      matches: this.errors.length === 0,
      errors: this.errors,
    };
  }

  /**
   * Add an error to the error list
   */
  addError(path, message) {
    this.errors.push({ path, message });
    if (this.verbose) {
      console.log(`  ❌ ${path}: ${message}`);
    }
  }

  /**
   * Compare two values (handles all FHIR types)
   */
  compareValue(expected, actual, path) {
    // Handle null/undefined
    if (expected === null || expected === undefined) {
      if (actual !== null && actual !== undefined) {
        this.addError(path, `Expected null/undefined but got ${JSON.stringify(actual)}`);
      }
      return;
    }

    if (actual === null || actual === undefined) {
      // Check if this is an optional property
      if (this.isOptional(expected)) {
        return; // OK - optional and missing
      }
      this.addError(path, `Expected ${JSON.stringify(expected)} but got null/undefined`);
      return;
    }

    // Handle special pattern matching
    if (typeof expected === 'string') {
      this.compareString(expected, actual, path);
      return;
    }

    // Handle arrays
    if (Array.isArray(expected)) {
      this.compareArray(expected, actual, path);
      return;
    }

    // Handle objects
    if (typeof expected === 'object') {
      this.compareObject(expected, actual, path);
      return;
    }

    // Handle primitives
    if (expected !== actual) {
      this.addError(path, `Expected ${expected} but got ${actual}`);
    }
  }

  /**
   * Compare string values with pattern matching
   */
  compareString(expected, actual, path) {
    if (typeof actual !== 'string') {
      this.addError(path, `Expected string but got ${typeof actual}: ${JSON.stringify(actual)}`);
      return;
    }

    // Special pattern matching
    switch (expected) {
      case '$id$':
        if (!ID_REGEX.test(actual)) {
          this.addError(path, `Expected valid FHIR id but got: ${actual}`);
        }
        break;
      case '$uuid$':
        if (!UUID_REGEX.test(actual)) {
          this.addError(path, `Expected UUID but got: ${actual}`);
        }
        break;
      case '$instant$':
      case '$datetime$':
        if (!INSTANT_REGEX.test(actual)) {
          this.addError(path, `Expected instant/datetime but got: ${actual}`);
        }
        break;
      case '$date$':
        if (!DATE_REGEX.test(actual)) {
          this.addError(path, `Expected date/datetime but got: ${actual}`);
        }
        break;
      case '$url$':
        if (!URL_REGEX.test(actual)) {
          this.addError(path, `Expected URL but got: ${actual}`);
        }
        break;
      case '$string$':
        if (actual.length === 0) {
          this.addError(path, `Expected non-empty string but got empty string`);
        }
        // Any non-empty string is valid
        break;
      case '$token$':
        if (!TOKEN_REGEX.test(actual)) {
          this.addError(path, `Expected token but got: ${actual}`);
        }
        break;
      case '$version$':
        if (!VERSION_REGEX.test(actual)) {
          this.addError(path, `Expected version but got: ${actual}`);
        }
        break;
      case '$semver$':
        if (!SEMVER_REGEX.test(actual)) {
          this.addError(path, `Expected semantic version but got: ${actual}`);
        }
        break;
      default:
        // Check if it's a regex pattern (starts with $regex: or similar)
        if (expected.startsWith('$regex:')) {
          const pattern = expected.substring(7);
          const regex = new RegExp(pattern);
          if (!regex.test(actual)) {
            this.addError(path, `Value "${actual}" does not match regex: ${pattern}`);
          }
        } else if (expected !== actual) {
          this.addError(path, `Expected "${expected}" but got "${actual}"`);
        }
        break;
    }
  }

  /**
   * Compare arrays (order-independent if configured)
   */
  compareArray(expected, actual, path) {
    if (!Array.isArray(actual)) {
      this.addError(path, `Expected array but got ${typeof actual}`);
      return;
    }

    // For arrays, we need to match each expected element
    // In order-independent mode, we try to find a matching actual element
    if (this.ignoreArrayOrder) {
      const matchedActual = new Set();

      for (let i = 0; i < expected.length; i++) {
        const expectedItem = expected[i];
        const itemPath = `${path}[${i}]`;

        // Try to find a matching actual item
        let found = false;
        for (let j = 0; j < actual.length; j++) {
          if (matchedActual.has(j)) continue;

          const actualItem = actual[j];
          const testMatcher = new FhirMatcher({ ...this, verbose: false });
          const result = testMatcher.match(expectedItem, actualItem, itemPath);

          if (result.matches) {
            matchedActual.add(j);
            found = true;
            break;
          }
        }

        if (!found) {
          this.addError(itemPath, `No matching element found in actual array for: ${JSON.stringify(expectedItem)}`);
        }
      }

      // Check if actual has extra elements (if expected doesn't allow it)
      // We're lenient here - extra elements are OK unless specified otherwise
    } else {
      // Order matters
      if (expected.length !== actual.length) {
        this.addError(path, `Expected array length ${expected.length} but got ${actual.length}`);
      }

      const length = Math.min(expected.length, actual.length);
      for (let i = 0; i < length; i++) {
        this.compareValue(expected[i], actual[i], `${path}[${i}]`);
      }
    }
  }

  /**
   * Compare objects
   */
  compareObject(expected, actual, path) {
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) {
      this.addError(path, `Expected object but got ${typeof actual}`);
      return;
    }

    // Check for $optional$ marker
    if (expected.$optional$ === true) {
      // This entire object is optional, so if we got here, the actual exists
      // Continue comparing its properties
    }

    // Get list of optional properties
    const optionalProps = new Set(expected['$optional-properties$'] || []);

    // Compare each property in expected
    for (const key of Object.keys(expected)) {
      // Skip special keys
      if (key.startsWith('$') && key.endsWith('$')) {
        continue;
      }

      const expectedValue = expected[key];
      const actualValue = actual[key];
      const propPath = `${path}.${key}`;

      // Check if property is optional
      const isOptional = optionalProps.has(key) || this.isOptional(expectedValue);

      if (actualValue === undefined || actualValue === null) {
        if (!isOptional) {
          this.addError(propPath, `Expected property is missing`);
        }
        continue;
      }

      this.compareValue(expectedValue, actualValue, propPath);
    }

    // We allow extra properties in actual (server may return more than expected)
  }

  /**
   * Check if a value is marked as optional
   */
  isOptional(value) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value.$optional$ === true;
    }
    return false;
  }
}

/**
 * Helper function for easy matching
 */
export function matchFhirResource(expected, actual, options = {}) {
  const matcher = new FhirMatcher(options);
  return matcher.match(expected, actual);
}
