export class MockNotFoundError extends Error {
  constructor() {
    super('Mock not found');
    this.name = 'MockNotFoundError';
  }
}
