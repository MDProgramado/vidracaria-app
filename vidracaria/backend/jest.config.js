module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests', '<rootDir>/src'],
  testMatch: ['**/*.test.ts', '**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.[tj]sx?$': 'ts-jest'
  },
  transformIgnorePatterns: [
    "/node_modules/(?!(@faker-js/faker)/)"
  ],
  collectCoverage: false,
  collectCoverageFrom: [
    'src/modules/**/*.ts',
    'src/shared/**/*.ts',
    '!src/**/*.d.ts',
    '!src/database/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['html', 'text'],
  coverageThreshold: {
    global: {
      branches: 85,
      lines: 85
    }
  },
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  // Evita "A worker process has failed to exit gracefully"
  forceExit: true,
  // Timeout extra para afterAll fechar conexões async (padrão 5s)
  testTimeout: 30000,
};
