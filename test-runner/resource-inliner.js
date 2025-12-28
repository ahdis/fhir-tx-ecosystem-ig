/**
 * Resource Inliner - converts URL references to inline resources
 *
 * This allows tests to work on read-only servers by sending resources
 * inline with the operation parameters instead of requiring PUT operations.
 */

import { loadResource } from './test-loader.js';

/**
 * Map of loaded setup resources by URL
 */
const resourceCache = new Map();

/**
 * Load and cache setup resources
 */
export function cacheSetupResources(setupPaths) {
  for (const path of setupPaths) {
    const resource = loadResource(path);
    if (resource.url) {
      resourceCache.set(resource.url, resource);
    }
  }
}

/**
 * Clear the resource cache
 */
export function clearResourceCache() {
  resourceCache.clear();
}

/**
 * Convert URL references to inline resources in Parameters
 *
 * This modifies the Parameters resource to include inline resources
 * instead of just URL references, allowing the operation to work
 * without the server having those resources pre-loaded.
 */
export function inlineResources(parameters, operation) {
  if (!parameters || !parameters.parameter) {
    return parameters;
  }

  // Clone to avoid modifying the original
  const result = JSON.parse(JSON.stringify(parameters));

  for (let i = 0; i < result.parameter.length; i++) {
    const param = result.parameter[i];

    // Handle $expand operation
    if (operation === 'expand' && param.name === 'url' && param.valueUrl) {
      const valueSet = resourceCache.get(param.valueUrl);
      if (valueSet) {
        // Replace url parameter with valueSet parameter containing the inline resource
        result.parameter[i] = {
          name: 'valueSet',
          resource: valueSet
        };
      }
    }

    // Handle $validate-code operation
    if (operation === 'validate-code') {
      // If there's a 'url' parameter, try to inline the ValueSet
      if (param.name === 'url' && param.valueUrl) {
        const valueSet = resourceCache.get(param.valueUrl);
        if (valueSet) {
          result.parameter[i] = {
            name: 'valueSet',
            resource: valueSet
          };
        }
      }
    }
  }

  // Also need to inline referenced CodeSystems within ValueSets
  result.parameter = result.parameter.map(param => {
    if (param.resource && param.resource.resourceType === 'ValueSet') {
      return {
        ...param,
        resource: inlineCodeSystemsInValueSet(param.resource)
      };
    }
    return param;
  });

  return result;
}

/**
 * Inline CodeSystems referenced by a ValueSet
 *
 * FHIR servers need both the ValueSet and its referenced CodeSystems.
 * This adds the CodeSystems as contained resources within the ValueSet.
 */
function inlineCodeSystemsInValueSet(valueSet) {
  if (!valueSet.compose || !valueSet.compose.include) {
    return valueSet;
  }

  const result = JSON.parse(JSON.stringify(valueSet));
  const containedCodeSystems = [];
  const referencedUrls = new Set();

  // Collect all referenced CodeSystem URLs
  for (const include of result.compose.include) {
    if (include.system) {
      referencedUrls.add(include.system);
    }
  }

  // Find those CodeSystems in our cache and add as contained resources
  for (const url of referencedUrls) {
    const codeSystem = resourceCache.get(url);
    if (codeSystem) {
      // Create a minimal contained version (some servers don't like full contained resources)
      const contained = {
        ...codeSystem,
        // Remove id to avoid conflicts
        id: undefined
      };
      containedCodeSystems.push(contained);
    }
  }

  if (containedCodeSystems.length > 0) {
    result.contained = containedCodeSystems;
  }

  return result;
}

/**
 * Get statistics about cached resources
 */
export function getCacheStats() {
  const stats = {
    total: resourceCache.size,
    byType: {}
  };

  for (const resource of resourceCache.values()) {
    const type = resource.resourceType;
    stats.byType[type] = (stats.byType[type] || 0) + 1;
  }

  return stats;
}
