import * as fs from 'fs';
import * as path from 'path';
import Ajv from 'ajv';

export class ValidationError extends Error {
  public errors: any;
  constructor(errors: any) {
    super(`Configuration validation failed: ${JSON.stringify(errors, null, 2)}`);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

export class JSONConfigManager {
  private data: any = {};

  /**
   * Load and parse a JSON configuration file.
   * Interpolates environment variables in the configuration.
   * @param filePath Path to the JSON configuration file.
   */
  public load(filePath: string): void {
    const absolutePath = path.resolve(filePath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Config file not found at path: ${absolutePath}`);
    }
    const rawData = fs.readFileSync(absolutePath, 'utf-8');
    let parsed: any;
    try {
      parsed = JSON.parse(rawData);
    } catch (err: any) {
      throw new Error(`Failed to parse JSON config file: ${err.message}`);
    }

    this.data = this.interpolateObject(parsed);
  }

  /**
   * Get a configuration value at the specified path.
   * @param keyPath Dot-separated path to the configuration value (e.g. 'database.host').
   * @param defaultValue Default value to return if the path does not exist.
   */
  public get(keyPath: string, defaultValue?: any): any {
    const val = this.getPath(this.data, keyPath);
    return val !== undefined ? val : defaultValue;
  }

  /**
   * Set a configuration value at the specified path.
   * Interpolates the value if it contains environment variable placeholders.
   * @param keyPath Dot-separated path to set the value at.
   * @param value Value to set.
   */
  public set(keyPath: string, value: any): void {
    const interpolatedValue = this.interpolateObject(value);
    this.setPath(this.data, keyPath, interpolatedValue);
  }

  /**
   * Validate the current configuration against a JSON Schema.
   * Throws ValidationError if validation fails.
   * @param schema JSON Schema object.
   */
  public validate(schema: any): boolean {
    const ajv = new Ajv({ allErrors: true });
    const validateFn = ajv.compile(schema);
    const valid = validateFn(this.data);
    if (!valid) {
      throw new ValidationError(validateFn.errors);
    }
    return true;
  }

  /**
   * Recursively interpolates environment variables in string values.
   */
  private interpolateObject(obj: any): any {
    if (obj === null || typeof obj !== 'object') {
      if (typeof obj === 'string') {
        return this.resolveEnv(obj);
      }
      return obj;
    }
    if (Array.isArray(obj)) {
      return obj.map(item => this.interpolateObject(item));
    }
    const result: any = {};
    for (const key of Object.keys(obj)) {
      result[key] = this.interpolateObject(obj[key]);
    }
    return result;
  }

  /**
   * Resolves environment variables from a string value.
   */
  private resolveEnv(val: string): any {
    const exactRegex = /^\$\{([a-zA-Z_][a-zA-Z0-9_]*)(?::-?([^}]*))?\}$/;
    const exactMatch = exactRegex.exec(val);
    if (exactMatch) {
      const varName = exactMatch[1];
      const defaultVal = exactMatch[2];
      const envVal = process.env[varName];
      if (envVal !== undefined) {
        return this.castValue(envVal);
      }
      if (defaultVal !== undefined) {
        return this.castValue(defaultVal);
      }
      return '';
    }

    const globalRegex = /\$\{([a-zA-Z_][a-zA-Z0-9_]*)(?::-?([^}]*))?\}/g;
    return val.replace(globalRegex, (match, varName, defaultVal) => {
      const envVal = process.env[varName];
      if (envVal !== undefined) {
        return envVal;
      }
      if (defaultVal !== undefined) {
        return defaultVal;
      }
      return '';
    });
  }

  /**
   * Casts a string representation of a value into its primitive type if applicable.
   */
  private castValue(val: string): any {
    if (val === 'true') return true;
    if (val === 'false') return false;
    if (val === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(val)) {
      return Number(val);
    }
    return val;
  }

  /**
   * Resolves a value from a nested object structure using a dot-separated path.
   */
  private getPath(obj: any, keyPath: string): any {
    if (!keyPath) return obj;
    const parts = keyPath.split('.');
    let current = obj;
    for (const part of parts) {
      if (current === null || typeof current !== 'object') {
        return undefined;
      }
      current = current[part];
    }
    return current;
  }

  /**
   * Sets a value in a nested object structure using a dot-separated path.
   */
  private setPath(obj: any, keyPath: string, value: any): void {
    if (!keyPath) return;
    const parts = keyPath.split('.');
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!(part in current) || current[part] === null || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part];
    }
    current[parts[parts.length - 1]] = value;
  }
}

// Export a default instance for convenience (as seen in the requirements `config.get(...)`)
const config = new JSONConfigManager();
export default config;
export { config };
