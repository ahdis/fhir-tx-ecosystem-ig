/**
 * FHIR Client for making requests to terminology servers
 */

import axios from 'axios';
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

    try {
      const response = await axios.put(url, resource, { headers });
      return response.data;
    } catch (error) {
      const status = error.response?.status || 'unknown';
      const text = error.response?.data || error.message;
      throw new Error(`Failed to upload ${resourceType}/${id}: ${status} ${JSON.stringify(text)}`);
    }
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

    if (config.verbose) {
      console.log(`  Requesting: ${method} ${url}`);
      if (parameters) {
        console.log(`  Parameters:`, JSON.stringify(parameters, null, 2));
      }
    }

    try {
      const response = method === 'GET'
        ? await axios.get(url, { headers })
        : await axios.post(url, parameters, { headers });

      if (config.verbose) {
        console.log(`  Response status: ${response.status}`);
        console.log(`  Response:`, JSON.stringify(response.data, null, 2));
      }

      return response.data;
    } catch (error) {
      if (error.response) {
        // Server responded with error
        if (config.verbose) {
          console.log(`  Response status: ${error.response.status}`);
          console.log(`  Response:`, JSON.stringify(error.response.data, null, 2));
        }
        // Return the error response data (it might be a valid OperationOutcome)
        return error.response.data;
      } else {
        // Network or other error
        throw new Error(`Request failed: ${error.message}`);
      }
    }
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
