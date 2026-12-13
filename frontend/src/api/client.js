import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
const auth = axios.create({ baseURL });
const client = axios.create({ baseURL });
let refreshing;

export function clearSession() {
  for (const key of ["access_token", "refresh_token", "user"]) localStorage.removeItem(key);
}

export async function revokeSession() {
  const refresh = localStorage.getItem("refresh_token");
  clearSession();
  if (refresh) await auth.post("/auth/logout/", { refresh }, { timeout: 5000 });
}

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  const session = localStorage.getItem("refresh_token");
  if (config.retried && config.session !== session) {
    throw new axios.CanceledError("The session changed before retrying the request.");
  }
  if (token && !config.url.startsWith("/auth/login/") && !config.url.startsWith("/auth/register/")) {
    config.headers.Authorization = "Bearer " + token;
    config.session = session;
  }
  return config;
});

client.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  const previous = request?.headers.Authorization;
  if (error.response?.status !== 401 || !previous) throw error;
  const refresh = localStorage.getItem("refresh_token");
  if (request.session !== refresh) throw error;
  if (!refresh || request.retried) {
    if (previous === "Bearer " + localStorage.getItem("access_token")) {
      clearSession();
      window.location.replace("/login");
    }
    throw error;
  }
  request.retried = true;

  try {
    if (previous === "Bearer " + localStorage.getItem("access_token")) {
      if (refreshing?.token !== refresh) {
        const operation = { token: refresh };
        operation.promise = auth.post("/auth/refresh/", { refresh }).then(({ data }) => {
          if (localStorage.getItem("refresh_token") !== refresh) throw error;
          localStorage.setItem("access_token", data.access);
        }).finally(() => {
          if (refreshing === operation) refreshing = undefined;
        });
        refreshing = operation;
      }
      await refreshing.promise;
    }
  } catch (failure) {
    if ([400, 401].includes(failure.response?.status) && localStorage.getItem("refresh_token") === refresh) {
      clearSession();
      window.location.replace("/login");
    }
    throw failure;
  }
  if (localStorage.getItem("refresh_token") !== refresh) throw error;
  return client(request);
});

export async function getAll(path, signal) {
  const results = [];
  let page = 1;
  let next;
  do {
    const { data } = await client.get(path, { params: { page }, signal });
    if (Array.isArray(data)) return data;
    results.push(...data.results);
    next = data.next;
    page += 1;
  } while (next);
  return results;
}

export default client;
