const store = require("../store");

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

function getProfileForApi(targetId, requestingUser) {
  if (!requestingUser) {
    return { error: "Authentication required", status: 401 };
  }
  const reqUserId = typeof requestingUser === "object" ? requestingUser.id : requestingUser;
  const reqRole = typeof requestingUser === "object" ? requestingUser.role : null;
  if (String(reqUserId) !== String(targetId) && reqRole !== "ADMINISTRATOR") {
    return { error: "Access denied", status: 403 };
  }
  const user = getFullProfile(targetId);
  if (!user) {
    return { error: "User not found", status: 404 };
  }
  const profile = JSON.parse(JSON.stringify(user));
  if (profile.orderHistory) {
    for (const order of profile.orderHistory) {
      delete order.accessToken;
    }
  }
  return { profile, status: 200 };
}

function authenticate(username, password) {
  const user = store.findUserByUsername(username);
  if (!user || user.password !== password) {
    return null;
  }
  return user;
}

module.exports = {
  getPublicProfile,
  getFullProfile,
  getProfileForApi,
  authenticate,
};
