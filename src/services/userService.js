const store = require("../store");
const { verifyPassword } = require("../lib/security");

function getPublicProfile(id) {
  const user = store.findUserById(id);
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    memberSince: user.memberSince,
  };
}

function getFullProfile(id) {
  return store.findUserById(id);
}

function authenticate(username, password) {
  const user = store.findUserByUsername(username);
  // Constant-time password verification against a stored scrypt hash.
  // Always run a verify even when the user is missing to reduce user
  // enumeration via timing.
  const stored = user
    ? user.passwordHash
    : "scrypt$0000000000000000000000000000000000000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000";
  const ok = verifyPassword(password, stored);
  if (!user || !ok) {
    return null;
  }
  return user;
}

module.exports = {
  getPublicProfile,
  getFullProfile,
  authenticate,
};
