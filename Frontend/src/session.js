// The token lives in sessionStorage, so closing the tab signs you out.
const KEY = "session";

const expiresAt = (token) => JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000;

export function getSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    if (s && expiresAt(s.token) > Date.now()) return s;
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked or unreadable: treat as signed out.
  }
  return null;
}

export const saveSession = ({ access_token, user }) =>
  sessionStorage.setItem(KEY, JSON.stringify({ token: access_token, email: user.email }));

export const clearSession = () => sessionStorage.removeItem(KEY);
