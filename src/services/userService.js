const store = require("../store");
const crypto = require("crypto");
const { ADMIN_PASSWORD, SHOPPER_PASSWORD } = require("../config/appConfig");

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

function sanitizeProfile(user) {
  if (!user) return null;
  const { password, orderHistory = [], ...profile } = user;
  return { ...profile, orderHistory: orderHistory.map(({ accessToken, ...order }) => order) };
}

function getProfileForApi(targetId, requestingUserId) {
  if (!requestingUserId) {
    return { error: "Authentication required", status: 401 };
  }
  if (String(targetId) !== String(requestingUserId)) {
    return { error: "Forbidden", status: 403 };
  }
  const profile = sanitizeProfile(getFullProfile(targetId));
  if (!profile) {
    return { error: "User not found", status: 404 };
  }
  return { profile, status: 200 };
}

function authenticate(username, password) {
  const user = store.findUserByUsername(username);
  const expected = user?.role === "ADMINISTRATOR" ? ADMIN_PASSWORD : SHOPPER_PASSWORD;
  if (!user || !expected || typeof password !== "string") {
    console.warn(JSON.stringify({ event: "auth_fail", username: String(username || "").slice(0, 64) }));
    return null;
  }
  const actualBuffer = Buffer.from(password);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) {
    console.warn(JSON.stringify({ event: "auth_fail", username: String(username || "").slice(0, 64) }));
    return null;
  }
  return user;
}

module.exports = {
  getPublicProfile,
  getFullProfile,
  sanitizeProfile,
  getProfileForApi,
  authenticate,
};
