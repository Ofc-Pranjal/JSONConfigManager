import config, { JSONConfigManager, ValidationError } from '../src/index';
import * as path from 'path';

describe('JSONConfigManager', () => {
  let manager: JSONConfigManager;

  beforeEach(() => {
    // We instantiate a new manager for isolated test cases
    manager = new JSONConfigManager();
  });

  describe('Basic Get / Set operations', () => {
    test('should set and get flat values', () => {
      manager.set('appName', 'my-app');
      expect(manager.get('appName')).toBe('my-app');
    });

    test('should set and get nested values', () => {
      manager.set('database.host', 'localhost');
      manager.set('database.port', 3306);
      expect(manager.get('database.host')).toBe('localhost');
      expect(manager.get('database.port')).toBe(3306);
    });

    test('should return default value if key path does not exist', () => {
      expect(manager.get('database.user', 'root')).toBe('root');
      expect(manager.get('nonexistent')).toBeUndefined();
      expect(manager.get('nonexistent', 'fallback')).toBe('fallback');
    });

    test('should overwrite existing paths correctly', () => {
      manager.set('a.b', 1);
      manager.set('a.b', 2);
      expect(manager.get('a.b')).toBe(2);
    });

    test('should create nested structure automatically when setting', () => {
      manager.set('x.y.z', 'nested');
      expect(manager.get('x')).toEqual({ y: { z: 'nested' } });
    });
  });

  describe('Environment Variable Interpolation', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    test('should load file and interpolate env vars using defaults when env vars are missing', () => {
      delete process.env.NODE_ENV;
      const configPath = path.join(__dirname, 'config.json');
      manager.load(configPath);

      expect(manager.get('database.host')).toBe('localhost');
      expect(manager.get('database.port')).toBe(5432); // should be cast to number
      expect(manager.get('database.name')).toBe('myapp_development');
      expect(manager.get('debug')).toBe(true); // should be cast to boolean
      expect(manager.get('optional')).toBe(''); // resolves to empty if not found and no default
    });

    test('should interpolate env vars with custom environment values', () => {
      process.env.DB_HOST = '127.0.0.1';
      process.env.DB_PORT = '9999';
      process.env.NODE_ENV = 'production';
      process.env.DEBUG_MODE = 'false';
      process.env.OPTIONAL_VAR = 'hello';

      const configPath = path.join(__dirname, 'config.json');
      manager.load(configPath);

      expect(manager.get('database.host')).toBe('127.0.0.1');
      expect(manager.get('database.port')).toBe(9999); // cast to number
      expect(manager.get('database.name')).toBe('myapp_production');
      expect(manager.get('debug')).toBe(false); // cast to boolean
      expect(manager.get('optional')).toBe('hello');
    });

    test('should interpolate when calling set() on dynamic string templates', () => {
      process.env.CUSTOM_VAL = 'dynamic';
      manager.set('custom', 'value_${CUSTOM_VAL}');
      expect(manager.get('custom')).toBe('value_dynamic');
    });
  });

  describe('Schema Validation', () => {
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

    test('should validate valid configuration successfully', () => {
      manager.set('database.host', 'localhost');
      manager.set('database.port', 5432);
      manager.set('debug', true);

      expect(() => manager.validate(schema)).not.toThrow();
      expect(manager.validate(schema)).toBe(true);
    });

    test('should throw ValidationError with details on invalid configuration', () => {
      // Missing required database.port, database.host is wrong type, debug is wrong type
      manager.set('database.host', 12345 as any);
      manager.set('debug', 'not-a-boolean');

      expect.assertions(3);
      try {
        manager.validate(schema);
      } catch (err: any) {
        expect(err).toBeInstanceOf(ValidationError);
        expect(err.errors).toBeDefined();
        expect(err.errors.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Default exported instance', () => {
    test('should work as a singleton/default config instance', () => {
      config.set('sharedKey', 'sharedValue');
      expect(config.get('sharedKey')).toBe('sharedValue');
    });
  });
});
