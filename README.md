# JSON Configuration Manager

A professional, robust, and lightweight Node.js utility for managing application configuration from JSON files. Written in TypeScript, it features nested values resolution, environment variable interpolation, default fallbacks, type casting, and schema validation.

## Features

- **Nested Key Resolution**: Get and set nested values using dot-separated notation (e.g. `'database.host'`).
- **Environment Variable Interpolation**: Substitute placeholders like `${VAR_NAME}` in your JSON files with values from `process.env`.
- **Default Values for Environment Variables**: Fall back to defaults using `${VAR_NAME:-default_value}` syntax.
- **Type Coercion**: Placeholders that comprise the entire string (e.g. `"${PORT}"`) automatically coerce to their primitive types (`number`, `boolean`, `null`), keeping your configuration types clean.
- **Schema Validation**: Validate your configurations against JSON Schema using the built-in integration with `ajv`.

---

## Installation

```bash
npm install
```

---

## API Usage

### 1. Simple Example

Create a `config.json` file:

```json
{
  "database": {
    "host": "${DB_HOST:-localhost}",
    "port": "${DB_PORT:-5432}",
    "name": "myapp_${NODE_ENV:-development}"
  },
  "debug": "${DEBUG_MODE:-true}"
}
```

Load and access configuration parameters in your JavaScript or TypeScript code:

```javascript
import config from 'json-config-manager';

// Load configuration file
config.load('./config.json');

// Get nested values
const host = config.get('database.host'); // returns 'localhost' (or process.env.DB_HOST if defined)
const port = config.get('database.port', 5432); // returns 5432 (coerced as a number)

// Set nested values
config.set('database.port', 3306);
```

### 2. Validation

Use standard JSON Schemas to validate the structure and type of your configuration parameters:

```javascript
import config from 'json-config-manager';

const schema = {
  type: 'object',
  properties: {
    database: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        port: { type: 'number' },
        name: { type: 'string' }
      },
      required: ['host', 'port']
    },
    debug: { type: 'boolean' }
  },
  required: ['database']
};

try {
  // Validate configuration against schema
  config.validate(schema);
  console.log("Configuration is valid!");
} catch (error) {
  console.error("Configuration is invalid:", error.errors);
}
```

---

## Reference API

### `config.load(filePath)`
Reads, parses, and interpolates environment variables inside the JSON file. Updates the manager's state.

### `config.get(keyPath, defaultValue?)`
Retrieves a value at a given dot-notation string `keyPath`. If the path is not found, returns `defaultValue`. If no default is supplied, returns `undefined`.

### `config.set(keyPath, value)`
Sets a value at `keyPath`. Supports deep object initialization for intermediate keys. String values are automatically interpolated.

### `config.validate(schema)`
Compiles and runs a JSON Schema validation using `ajv`. If errors are found, throws a `ValidationError` containing the list of validation errors.

---

## Running Tests

Run the comprehensive unit test suite via Jest:

```bash
npm test
```
