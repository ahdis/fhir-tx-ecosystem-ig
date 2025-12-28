/**
 * FHIR Client for making requests to terminology servers
 */

import { config } from './config.js';

export class FhirClient {
  constructor(baseUrl = config.fhirServer, apiKey = config.apiKey) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.apiKey = apiKey;
  }

  /**
   * Upload a resource to the server
   */
  async uploadResource(resource) {
    const resourceType = resource.resourceType;
    const id = resource.id;

    if (!resourceType || !id) {
      throw new Error('Resource must have resourceType and id');
    }

    const url = `${this.baseUrl}/${resourceType}/${id}`;
    const headers = {
      'Content-Type': 'application/fhir+json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify(resource),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to upload ${resourceType}/${id}: ${response.status} ${text}`);
    }

    return await response.json();
  }

  /**
   * Execute a FHIR operation
   */
  async executeOperation(operation, parameters) {
    const url = this.getOperationUrl(operation);
    const headers = {
      'Content-Type': 'application/fhir+json',
      'Accept': 'application/fhir+json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const method = operation === 'metadata' || operation === 'term-caps' ? 'GET' : 'POST';
    const options = {
      method,
      headers,
    };

    if (method === 'POST' && parameters) {
      options.body = JSON.stringify(parameters);
    }

    if (config.verbose) {
      console.log(`  Requesting: ${method} ${url}`);
      if (parameters) {
        console.log(`  Parameters:`, JSON.stringify(parameters, null, 2));
      }
    }

    const response = await fetch(url, options);

    const responseText = await response.text();
    let result;

    try {
      result = JSON.parse(responseText);
    } catch (e) {
      throw new Error(`Failed to parse response: ${responseText}`);
    }

    if (config.verbose) {
      console.log(`  Response status: ${response.status}`);
      console.log(`  Response:`, JSON.stringify(result, null, 2));
    }

    return result;
  }

  /**
   * Get the URL for a specific operation
   */
  getOperationUrl(operation) {
    switch (operation) {
      case 'metadata':
        return `${this.baseUrl}/metadata`;
      case 'term-caps':
        return `${this.baseUrl}/metadata?mode=terminology`;
      case 'expand':
        return `${this.baseUrl}/ValueSet/$expand`;
      case 'validate-code':
        return `${this.baseUrl}/ValueSet/$validate-code`;
      case 'lookup':
        return `${this.baseUrl}/CodeSystem/$lookup`;
      case 'translate':
        return `${this.baseUrl}/ConceptMap/$translate`;
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }
  }
}
