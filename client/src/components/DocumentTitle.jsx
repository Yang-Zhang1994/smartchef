import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const BASE = "SmartChef";

function suffixForPath(pathname) {
  if (pathname === "/") return "Home";
  if (pathname === "/login") return "Log in";
  if (pathname === "/register") return "Register";
  if (pathname === "/search") return "Search by ingredients";
  if (pathname === "/ingredients") return "Ingredients";
  if (pathname === "/recipes/new") return "Add recipe";
  if (pathname === "/recipes") return "Recipes";
  if (/^\/recipes\/\d+\/edit$/.test(pathname)) return "Edit recipe";
  if (/^\/recipes\/\d+$/.test(pathname)) return "Recipe";
  return null;
}

export default function DocumentTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const s = suffixForPath(pathname);
    document.title = s ? `${BASE} — ${s}` : BASE;
  }, [pathname]);

  return null;
}
