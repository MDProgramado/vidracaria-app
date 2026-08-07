// Mock database for unit tests that don't need DB connection
const db = jest.fn() as any;
db.transaction = jest.fn();
export default db;
