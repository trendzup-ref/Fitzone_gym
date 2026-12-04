import axios from "axios";

const API = axios.create({
  baseURL:
    import.meta.env.VITE_BACKEND_URL ||
    "https://fitzone-gym-one-peach.vercel.app/api",
  withCredentials: true,
});

export default API;