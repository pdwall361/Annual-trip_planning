export function createMemory() {
  const users = new Map(),
    responses = new Map();
  let active;
  const votes = new Map();
  return {
    async poll() {
      return active;
    },
    async publish(id, choices) {
      active = { id, choices };
      votes.clear();
    },
    async votes() {
      return [...votes.values()];
    },
    async vote(id, username, choice) {
      votes.set(username, { username, choice });
    },
    async register(u) {
      if (users.has(u.username)) return false;
      users.set(u.username, u);
      return true;
    },
    async getUser(k) {
      return users.get(k) || null;
    },
    async getResponse(k) {
      return responses.get(k)?.body || null;
    },
    async saveResponse(k, body) {
      responses.set(k, { body, updated_at: new Date().toISOString() });
    },
    async listResponses() {
      return [...users.values()].map((u) => ({
        username: u.username,
        name: u.name,
        ...(responses.get(u.username) || { body: null, updated_at: null }),
      }));
    },
    async deleteResponse(k) {
      responses.delete(k);
    },
  };
}
