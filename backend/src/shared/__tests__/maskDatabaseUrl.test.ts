import { maskDatabaseUrl } from '../maskDatabaseUrl';

describe('maskDatabaseUrl', () => {
  it('hides the password and keeps user, host and database', () => {
    expect(maskDatabaseUrl('postgres://vidracaria_user:s3cr3t@postgres:5432/vidracaria'))
      .toBe('postgres://vidracaria_user:***@postgres:5432/vidracaria');
  });

  it('hides passwords that contain special characters', () => {
    expect(maskDatabaseUrl('postgresql://u:p%40ss:w0rd@db/x')).toBe('postgresql://u:***@db/x');
  });

  it('leaves URLs without password unchanged', () => {
    expect(maskDatabaseUrl('postgres://localhost/vidtest')).toBe('postgres://localhost/vidtest');
    expect(maskDatabaseUrl('sqlite://./dev.sqlite3')).toBe('sqlite://./dev.sqlite3');
  });

  it('handles an empty value', () => {
    expect(maskDatabaseUrl(undefined)).toBe('(não definida)');
  });
});
