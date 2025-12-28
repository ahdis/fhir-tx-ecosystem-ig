# FHIR Terminology Server Test Runner (Vitest)

This is a Vitest-based test runner for FHIR terminology servers. It reads test cases from `tests/test-cases.json` and executes them against a configurable FHIR terminology server.

## Features

- 🚀 Fast execution with Vitest
- 🔧 Configurable FHIR server URL
- 🎯 Test filtering by name or mode
- 📊 Detailed comparison of expected vs actual responses
- 🔍 Support for FHIR-specific patterns ($id$, $uuid$, $instant$, etc.)
- 🔄 Order-independent array comparison
- 📝 Optional property handling

## Installation

```bash
npm install
```

## Configuration

Configure the test runner using environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `FHIR_SERVER` | `https://tx.fhir.org/r5` | FHIR server base URL |
| `FHIR_API_KEY` | (empty) | API key for authentication |
| `FHIR_VERSION` | `R5` | FHIR version (R3, R4, R5) |
| `TEST_FILTER` | (empty) | Run only tests matching this string |
| `TEST_MODES` | `general` | Comma-separated list of modes to run |
| `TEST_OUTPUT` | `./test-results` | Output directory for failed tests |
| `VERBOSE` | `false` | Enable verbose logging |

## Usage

### Run all tests

```bash
npm test
```

### Run tests against a specific server

```bash
FHIR_SERVER=https://your-server.com/fhir npm test
```

### Run specific tests

```bash
# Run only tests with "expand" in the name
TEST_FILTER=expand npm test

# Run only metadata tests
TEST_FILTER=metadata npm test
```

### Run tests with specific modes

```bash
# Run only general mode tests
TEST_MODES=general npm test

# Run tx.fhir.org specific tests
TEST_MODES=tx.fhir.org npm test

# Run multiple modes
TEST_MODES=general,flat npm test
```

### Run with verbose output

```bash
VERBOSE=true npm test
```

### Run with API authentication

```bash
FHIR_API_KEY=your-api-key FHIR_SERVER=https://your-server.com/fhir npm test
```

### Run in watch mode (for development)

```bash
npm test -- --watch
```

### Run and generate UI

```bash
npm run test:ui
```

## Test Case Format

Test cases are defined in `tests/test-cases.json`. Each test suite contains:

- `setup`: Array of resource files to upload before tests
- `tests`: Array of test cases

Each test case has:
- `name`: Test identifier
- `description`: Human-readable description
- `operation`: FHIR operation (expand, validate-code, metadata, etc.)
- `request`: Path to request Parameters resource (optional)
- `response`: Path to expected response resource

## Special Patterns

The test framework supports special patterns in expected responses:

- `$id$` - Matches any valid FHIR id
- `$uuid$` - Matches a UUID
- `$instant$` - Matches a FHIR instant/datetime
- `$optional$` - Marks an object as optional
- `$optional-properties$` - Array of property names that are optional

Example:

```json
{
  "resourceType": "ValueSet",
  "id": "$id$",
  "expansion": {
    "identifier": "$uuid$",
    "timestamp": "$instant$"
  }
}
```

## Important Note About Server Requirements

**The test suite requires servers to "accept code systems on the fly"** (per the [test case documentation](../input/pagecontent/testcases.md)).

### Why tests need custom CodeSystems/ValueSets

Tests send Parameters like:
```json
{
  "parameter": [{
    "name": "url",
    "valueUrl": "http://hl7.org/fhir/test/ValueSet/simple-all"
  }]
}
```

The server must resolve this URL to an actual resource. This implementation supports two approaches:

**Approach 1: Upload resources (traditional)**
- Upload CodeSystems and ValueSets via PUT before running tests
- Requires write access to the server
- Most compatible with servers

**Approach 2: Inline resources (automatic fallback)**
- Convert URL references to inline resources in Parameters
- Send CodeSystems as contained resources within ValueSets
- Requires server support for contained resources in operations
- **This is attempted automatically when setup resources are present**

### tx.fhir.org Limitations

The public tx.fhir.org server:
- ❌ Is read-only (no PUT/POST support)
- ❌ Does not process contained CodeSystems in $expand operations
- ✅ Works for tests using standard terminologies
- ✅ Works for metadata/capability tests

**Tests that work on tx.fhir.org:**
- `metadata` - Server capability statement
- `term-caps` - Terminology capabilities
- Any tests using standard CodeSystems already on the server

**Tests that need a writable server:**
- `simple-cases` - Custom test CodeSystems
- Most validation and expansion tests with custom terminologies

### Running the full test suite

To run all tests, use a FHIR terminology server that supports **one of**:
1. Write operations (PUT/POST) for CodeSystems and ValueSets
2. Contained resources in terminology operations (less common)

Examples:
- Local HAPI FHIR server
- Ontoserver (with appropriate permissions)
- Custom terminology server implementations

## Examples

### Test against tx.fhir.org (metadata tests only)

```bash
TEST_FILTER=metadata npm test
```

### Test against a local server

```bash
FHIR_SERVER=http://localhost:8080/fhir npm test
```

### Test only expansion operations

```bash
TEST_FILTER=expand npm test
```

### Debug a failing test

```bash
VERBOSE=true TEST_FILTER="simple-expand-all" npm test
```

## Comparison with Java Validator

The Java HL7 FHIR Validator can also run these tests:

```bash
java -jar validator_cli.jar -txtests -source . -tx https://tx.fhir.org -version R5
```

This Vitest implementation offers:
- ✅ Faster execution
- ✅ Better integration with modern JavaScript tooling
- ✅ Watch mode for development
- ✅ Interactive UI
- ✅ Easier to extend and customize
- ✅ No Java dependencies required

## Project Structure

```
test-runner/
├── config.js           # Configuration management
├── fhir-client.js      # FHIR server client
├── matcher.js          # Resource comparison logic
├── test-loader.js      # Test case loading utilities
├── test-suite.test.js  # Main vitest test file
└── README.md           # This file

tests/
├── test-cases.json     # Test definitions
├── simple/             # Simple test cases
├── versions/           # Version-specific tests
└── ...                 # Other test suites
```

## Contributing

To add new tests:
1. Add test resources to the `tests/` directory
2. Update `tests/test-cases.json` with the new test definition
3. Run the tests to verify

## License

CC0 - Creative Commons Public Domain
