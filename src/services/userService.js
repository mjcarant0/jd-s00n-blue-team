const store = require("../store");
const CryptoUtil = require("../lib/cryptoUtil");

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

function getAccountProfile(id) {
  const user = store.findUserById(id);
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  if (Array.isArray(safe.orderHistory)) {
    safe.orderHistory = safe.orderHistory.map((o) => {
      const { accessToken, ...rest } = o;
      return rest;
    });
  }
  return safe;
}

function getProfileForApi(targetId, requestingUser) {
  if (
    !requestingUser ||
    String(requestingUser.id) !== String(targetId)
  ) {
    return { error: "Forbidden", status: 403 };
  }
  if (!store.findUserById(targetId)) {
    return { error: "User not found", status: 404 };
  }
  return { profile: getPublicProfile(targetId), status: 200 };
}

function authenticate(username, password) {
  const user = store.findUserByUsername(username);
  if (!user || !user.passwordHash) return null;
  if (!CryptoUtil.verifyScryptPassword(password, user.passwordHash)) return null;
  return user;
}

module.exports = {
  getPublicProfile,
  getAccountProfile,
  getFullProfile: getAccountProfile,
  getProfileForApi,
  authenticate,
};